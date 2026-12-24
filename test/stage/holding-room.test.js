// The room for what a thing holds: in the picture, and between its neighbours.
import { test } from 'node:test';
import { add, axes, box, cells, col, grid, list, over, plane, row, say, show, text } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { expectInsideFrames } from '../support/movement.js';
import { bottom, middleX, placeAt } from '../support/probe.js';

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

test('hold: what is wider than its holder hangs under the middle of it', () => {
  const HOLDERS = {
    dot: () => {
      const plot = axes({ x: [0, 4], y: [0, 4] });
      show(plot);
      return () => add(plot.dot(2, 2));
    },
    vector: () => {
      const grid4 = plane(4);
      show(grid4);
      return () => add(grid4.vector(1, 2));
    },
    box: () => {
      const small = box('x');
      show(small);
      return () => small;
    },
  };
  for (const [name, showIt] of Object.entries(HOLDERS)) {
    let holder;
    const held = {};
    const film = build(() => {
      const holderNow = showIt();
      held.part = box('a repository of its own');
      say`One ${() => {
        holder = holderNow();
        holder.hold(held.part);
      }}two three four five six.`;
    });
    near(
      middleX(placeAt(film, held.part, 2.3)),
      middleX(placeAt(film, holder, 2.3)),
      1,
      `${name}:`,
    );
  }
});

test('hold: a box is no wider for what it holds', () => {
  const widthWith = (words) => {
    let holder;
    const film = build(() => {
      holder = box('x');
      show(row(holder, box('y')));
      say`One ${() => words && holder.hold(box(words))}two three four five six.`;
    });
    const { w, k } = placeAt(film, holder, 2.3);
    return w / k;
  };
  near(widthWith('a repository that has a very long name'), widthWith(null), 0.01);
});

test('hold: what is higher than its holder lies on none of the neighbours', () => {
  for (const side of ['left', 'right']) {
    let above;
    let tall;
    let below;
    const film = build(() => {
      const holder = box('holder');
      [above, below] = [box('a wide box above'), box('a wide box below')];
      tall = list(['one', 'two', 'three', 'four', 'five']);
      show(col(above, holder, below));
      say`One ${() => holder.hold(tall, { side })}two three four five six.`;
    });
    const [over1, held, under] = [above, tall, below].map((part) => placeAt(film, part, 2.3));
    ok(held.y >= bottom(over1), `${side}: it lies on what is above`);
    ok(bottom(held) <= under.y, `${side}: it lies on what is below`);
    same(problemsOf(film), []);
  }
});
