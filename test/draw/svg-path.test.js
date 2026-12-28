// The outlines of an SVG path as steps of the pen: 0 move, 1 line, 2 curve, 3 close.
import { test } from 'node:test';
import { parse } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';

test('path: a smooth curve leaves in the direction in which the curve before it arrived', () => {
  const curve = [2, 1, 2, 3, 4, 5, 5];
  same(parse('M0 0C1 2 3 4 5 5S8 9 10 10'), [0, 0, 0, ...curve, 2, 7, 6, 8, 9, 10, 10]);
  same(parse('M0 0c1 2 3 4 5 5s3 4 5 5'), parse('M0 0C1 2 3 4 5 5S8 9 10 10'));
});

test('path: after a line a smooth curve leaves towards its second point', () => {
  same(parse('M0 0L4 4S8 9 10 10'), [0, 0, 0, 1, 4, 4, 2, 4, 4, 8, 9, 10, 10]);
});

test('path: a number may have an exponent, as javascript writes what is nearly 0', () => {
  same(parse('M0 9.18e-17L1.5E2 2e+1'), [0, 0, 9.18e-17, 1, 150, 20]);
  same(parse(`M3 0L${100 * Math.cos(Math.PI / 2)} 5Z`), [
    0,
    3,
    0,
    1,
    100 * Math.cos(Math.PI / 2),
    5,
    3,
  ]);
});

test('path: a letter that is no command is refused, an e too', () => {
  for (const [d, letter] of [
    ['M0 0 E9 9', 'E'],
    ['M0 0x5', 'x'],
  ]) {
    let said;
    try {
      parse(d);
    } catch (error) {
      said = error.message;
    }
    same(said, `pen: path command '${letter}'`);
  }
});

/** Points on every curve of a path. */
function pointsOn(path) {
  const points = [];
  let [x0, y0] = [0, 0];
  for (let i = 0; i < path.length; ) {
    const op = path[i];
    if (op === 2) {
      const [x1, y1, x2, y2, x3, y3] = path.slice(i + 1, i + 7);
      for (const u of [0.25, 0.5, 0.75, 1]) {
        const v = 1 - u;
        const at = (a, b, c, d) => v ** 3 * a + 3 * v * v * u * b + 3 * v * u * u * c + u ** 3 * d;
        points.push([at(x0, x1, x2, x3), at(y0, y1, y2, y3)]);
      }
    }
    const length = [3, 3, 7, 1][op];
    if (op < 3) [x0, y0] = path.slice(i + length - 2, i + length);
    i += length;
  }
  return points;
}

test('path: an arc with two radii is one of an ellipse, also when it is turned', () => {
  // the lid of a drum: from its left end over the top to its right end
  const lid = pointsOn(parse('M100 200 A186 30 0 0 1 472 200'));
  for (const [x, y] of lid) {
    near(((x - 286) / 186) ** 2 + ((y - 200) / 30) ** 2, 1, 0.001);
    ok(y <= 200.001, `${y} is below the ends`);
  }
  near(Math.min(...lid.map(([, y]) => y)), 170, 0.1);
  const front = pointsOn(parse('M100 200 A186 30 0 0 0 472 200'));
  near(Math.max(...front.map(([, y]) => y)), 230, 0.1);

  // turned by a quarter it stands: 30 wide to each side, 186 high
  const stands = pointsOn(parse('M300 14 A186 30 90 0 1 300 386'));
  for (const [x, y] of stands) near(((x - 300) / 30) ** 2 + ((y - 200) / 186) ** 2, 1, 0.001);
});

test('path: an arc whose radii are too small for its ends grows, and one without a radius is a line', () => {
  const grown = pointsOn(parse('M0 0 A20 10 0 0 1 80 0'));
  near(Math.min(...grown.map(([, y]) => y)), -20, 0.1);
  same(parse('M0 0 A0 10 0 0 1 80 0'), [0, 0, 0, 1, 80, 0]);
});
