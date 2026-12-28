// One rule for how long a change with .to() lasts, whatever it changes: as long as the words up to
// the next change, or { d } seconds, and no word waits for it.
import { test } from 'node:test';
import {
  add,
  axes,
  box,
  custom,
  number,
  plane,
  row,
  ruler,
  say,
  shapes,
  show,
  value,
} from 'onword';
import { ok, same } from '../support/assert.js';
import { build, refusalsOf } from '../support/build.js';

const round = (x) => Math.round(x * 100) / 100;

/** A bar whose length is a state of the drawing, or read from what is given. */
const bar = (state) =>
  custom({
    w: 900,
    h: 60,
    state: { much: state },
    draw: (pen, s) => pen.rect(0, 0, 10 + 80 * s.much, 60, { fill: 'good' }),
  });

/** What can be told to go to a number: what is shown, and how. */
const KINDS = {
  'a value': () => {
    const much = value(1);
    return [bar(() => much.now), (n, options) => much.to(n, options)];
  },
  'a state of a drawing': () => {
    const drawing = bar(1);
    return [drawing, (n, options) => drawing.to({ much: n }, options)];
  },
  'a dot on axes': () => {
    const plot = axes({ x: [0, 10], y: [0, 10] });
    const dot = plot.dot(1, 5);
    return [[plot, dot], (n, options) => dot.to(n, options)];
  },
  'a level on axes': () => {
    const plot = axes({ x: [0, 10], y: [0, 10] });
    const level = plot.level(1, 'most');
    return [[plot, level], (n, options) => level.to(n, options)];
  },
  'a circle': () => {
    const board = shapes();
    const ring = board.circle(1);
    return [[board, ring], (n, options) => ring.to(n, options)];
  },
  'a line on axes': () => {
    const plot = axes({ x: [0, 10], y: [0, 10] });
    const line = plot.line([1, 1], [2, 2]);
    return [[plot, line], (n, options) => line.to([1, 1], [2, n], options)];
  },
  'a step on axes': () => {
    const plot = axes({ x: [0, 10], y: [0, 10] });
    const step = plot.step([1, 1], [2, 2]);
    return [[plot, step], (n, options) => step.to([1, 1], [2, n], options)];
  },
  'the window of axes': () => {
    const plot = axes({ x: [0, 10], y: [0, 10] });
    return [plot, (n, options) => plot.to({ x: [0, n] }, options)];
  },
  'the range of a plane': () => {
    const grid = plane(4);
    return [grid, (n, options) => grid.to(n, options)];
  },
  'the matrix of a plane': () => {
    const grid = plane(8);
    return [
      grid,
      (n, options) =>
        grid.to(
          [
            [1, n / 10],
            [0, 1],
          ],
          options,
        ),
    ];
  },
  'the present of a ruler': () => {
    const day = ruler({ from: 0, to: 10, now: 3 });
    return [day, (n, options) => day.to(n, options)];
  },
  'a number': () => {
    const count = number(1);
    return [count, (n, options) => count.to(n, options)];
  },
};

/** [how long it lasts, how long after the first line the next one begins] with these options at the second word of eight. */
function lasting(make, options) {
  const film = build(() => {
    const [thing, to] = make();
    const [stage, ...pieces] = [thing].flat();
    show(stage);
    add(...pieces);
    say`One ${() => to(5, options)}two three four five six seven eight.`;
    say`And on it goes.`;
  });
  const changes = film.events.filter((e) => e.t > 0 && ['value', 'change'].includes(e.kind));
  const d = Math.max(...changes.map((e) => e.d));
  return [round(d), round(film.lines[1].start - film.lines[0].start)];
}

test('how long: .to() lasts as long as the words, for a value, a state of a drawing and a part alike', () => {
  const [[first, begins], ...others] = Object.values(KINDS).map((make) => lasting(make));
  ok(first > 2 && first <= 2.4, `it lasts ${first} s`);
  for (const other of others) same(other, [first, begins]);
});

test('how long: { d } sets the seconds, for a value, a state of a drawing and a part alike', () => {
  for (const make of Object.values(KINDS)) same(lasting(make, { d: 1.5 })[0], 1.5);
});

test('how long: at an even pace it has gone half of the way after half of the seconds, a run and a state of a drawing alike', () => {
  const GOES = {
    'a run': () => {
      const much = value(0);
      return [bar(() => much.now), () => much.run(8, { d: 4 })];
    },
    'a state of a drawing': () => {
      const drawing = bar(0);
      return [drawing, () => drawing.to({ much: 8 }, { d: 4, even: true })];
    },
  };
  for (const [name, make] of Object.entries(GOES)) {
    let drawing;
    const film = build(() => {
      const [thing, go] = make();
      drawing = thing;
      show(drawing);
      say`One ${go}two three.`;
    });
    same(film.problems, []);
    const [{ t }] = film.cues;
    const muchAt = (s) => round(film.at(t + s, () => drawing.read().much));
    same([0, 1, 2, 3, 4, 5].map(muchAt), [0, 2, 4, 6, 8, 8], name);
  }
});

test('how long: an option that a value does not know is told, and never dropped', () => {
  const told = (change) =>
    build(() => {
      const much = value(1);
      show(bar(() => much.now));
      say`One ${() => change(much)}two three.`;
    }).problems.map(({ what }) => what);
  same(
    told((much) => much.run(5, { seconds: 2 })),
    ['value().run() has no option "seconds"'],
  );
  same(
    told((much) => much.to(5, { even: true })),
    ['value().to() has no option "even"'],
  );
  same(
    told((much) => much.flow(1, { from: 2 })),
    ['value().flow() has no option "from"'],
  );
  same(
    told((much) => much.set(5, { d: 2 })),
    ['value().set() has no option "d"'],
  );
});

test('how long: a state that is called like an option of .to() is told when the drawing is made, with the names that are taken', () => {
  for (const name of ['d', 'even', 'sound']) {
    const { problems } = build(() => {
      const drawing = custom({ w: 90, h: 90, state: { a: 0, [name]: 0 }, draw: () => {} });
      show(drawing);
      say`One ${() => drawing.to({ [name]: 1 })}two three four five six seven eight.`;
    });
    same(
      problems.map(({ what }) => what),
      [`the state "${name}" of a custom() has a name that .to() takes as an option`],
    );
    ok(/taken are t, w, h, .*, d, even, sound$/.test(problems[0].fix), problems[0].fix);
  }
});

test('how long: a change is over in time for the next picture, so that no word waits', () => {
  const startsWith = (change) =>
    build(() => {
      const much = value(0);
      const drawing = bar(() => much.now);
      show(drawing);
      say`One two ${() => change?.(much)}three four five six.`;
      say`Then ${() => show(row(drawing, box('b')))}comes another one.`;
    }).lines.map((line) => round(line.start));
  same(
    startsWith((much) => much.to(10)),
    startsWith(null),
  );
});

test('how long: what is too far for its words is told with the seconds that it needs, and not made longer in silence', () => {
  const make = () =>
    build(() => {
      const at = value(0);
      show(
        custom({
          w: 1700,
          h: 60,
          draw: (pen) => pen.text('here', 1600 * at.now, 30, { size: 'l' }),
        }),
      );
      say`One two three four five six ${() => at.to(1)}seven ${() => at.to(0, { d: 3 })}eight nine ten.`;
      say`And on it goes for a while.`;
    });
  const [first] = make().events.filter((e) => e.kind === 'value');
  ok(first.d <= 0.6, `it lasts ${first.d} s`);
  const [told] = refusalsOf(make());
  ok(/nobody can follow/.test(told), told);
});
