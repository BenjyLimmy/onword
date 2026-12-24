// shapes: a piece of a line, a slice and columns of squares, and what is said when one cannot be read.
import { test } from 'node:test';
import { say, shapes, show } from 'onword';
import { near, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';

/** The rings, in units, of a shape that `make` puts on a board. */
function ringsOf(make) {
  let shape;
  const film = build(() => {
    const board = shapes();
    shape = make(board);
    show(board, shape);
    say`One two three.`;
  });
  same(problemsOf(film), []);
  return film.at(1, () => shape.geometry().rings);
}

const areaOf = (ring) =>
  Math.abs(
    ring.reduce((sum, [x, y], i) => {
      const [nextX, nextY] = ring[(i + 1) % ring.length];
      return sum + (x * nextY - nextX * y) / 2;
    }, 0),
  );

test('shapes: a segment goes from one place to the other', () => {
  const [[[x0, y0], [x1, y1]]] = ringsOf((board) => board.segment([0, 0], [3, 4]));
  same([x1 - x0, y1 - y0], [3, 4]);
});

test('shapes: a sector of 90 degrees has a quarter of the area of its circle', () => {
  const [ring] = ringsOf((board) => board.sector(2, 0, 90));
  near(areaOf(ring), Math.PI, 0.01);
});

test('shapes: tiles are unit squares, as many in each column as its number says', () => {
  const rings = ringsOf((board) => board.tiles([1, 2, 3]));
  const leftOf = (ring) => Math.min(...ring.map(([x]) => x));
  same(rings.map(areaOf), [1, 1, 1, 1, 1, 1]);
  const lefts = rings.map(leftOf);
  const first = Math.min(...lefts);
  const inColumn = (n) => lefts.filter((left) => left === first + n).length;
  same([0, 1, 2].map(inColumn), [1, 2, 3]);
});

test('shapes: numbers that cannot be read are told with an example', () => {
  const film = build(() => {
    const board = shapes();
    show(board, board.segment([0, 0]), board.sector('a'), board.tiles([]));
    say`One two three.`;
  });
  same(problemsOf(film), [
    'a segment goes from one place to another',
    "sector() needs numbers, not 'a'",
    'tiles need the height of every column',
  ]);
});
