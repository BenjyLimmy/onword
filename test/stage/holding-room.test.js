// The room for what a thing holds.
import { test } from 'node:test';
import { box, cells, col, grid, list, over, row, say, show, text } from 'onword';
import { same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { expectInsideFrames } from '../support/movement.js';

const LAYOUTS = {
  row: () => row(box('x'), box('y')),
  col: () => col(box('x'), box('y'), box('z'), box('last')),
  grid: () => grid(2, box('x'), box('y'), box('z')),
  over: () => over(cells(9), text('nine')),
};

test('hold: the picture has room for what a layout without a frame holds', () => {
  for (const make of Object.values(LAYOUTS))
    for (const side of ['bottom', 'top', 'left', 'right']) {
      const film = build(() => {
        const layout = make();
        show(layout);
        say`One ${() => layout.hold(list(['one', 'two', 'three', 'four']), { side })}two three four five.`;
      });
      expectInsideFrames(film);
      same(problemsOf(film), []);
    }
});
