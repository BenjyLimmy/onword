// The outlines of an SVG path as steps of the pen: 0 move, 1 line, 2 curve, 3 close.
import { test } from 'node:test';
import { parse } from '../../src/draw/index.js';
import { same } from '../support/assert.js';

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
