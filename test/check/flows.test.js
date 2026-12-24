// What check says of a picture in which things flow: how fast they are, and whether they are enough to look at.
import { test } from 'node:test';
import { add, axes, custom, say, show, value } from 'onword';
import { findings } from '../../src/check/pace-findings.js';
import { travels } from '../../src/check/travels.js';
import { ok, same } from '../support/assert.js';
import { build, problemsOf, refusalsOf } from '../support/build.js';

const ROAD_PX = 1500;
const GAP_PX = 300;
const LONG = 'one two three four five six seven eight nine ten, and one two three four five six.';

/** Cars that all look the same and begin again on the left; `gone(s)`: how far they went, in px. */
const road = (gone) =>
  custom({
    w: ROAD_PX,
    h: 700,
    name: 'road',
    draw(pen, s) {
      for (let i = 0; i < ROAD_PX / GAP_PX; i++) {
        pen.rect((i * GAP_PX + gone(s)) % ROAD_PX, 300, 60, 40, { fill: 'good' });
      }
    },
  });

/** Cars that a value moves, which `drive` gets. */
const driven = (drive) =>
  build(() => {
    const at = value(0);
    show(road(() => at.now));
    say`One ${() => drive(at)}two three four five six seven eight nine ten eleven twelve.`;
  });

const fastest = (film) => Math.max(0, ...travels(film).map((way) => way.peak));

test('flows: equal things that go by one after the other are as fast as each of them is', () => {
  const run = driven((at) => at.run(240 * 4.4));
  ok(Math.abs(fastest(run) - 240) < 30, `${fastest(run)} px a second`);
  same(refusalsOf(run), []);
  const flow = driven((at) => at.flow(240));
  ok(Math.abs(fastest(flow) - 240) < 30, `${fastest(flow)} px a second`);
  same(refusalsOf(flow), []);
});

test('flows: what flows too fast to follow is refused, with what to write', () => {
  const film = driven((at) => at.flow(6000));
  const [told] = refusalsOf(film);
  ok(/"road" goes 6,\d+ px a second: nobody can follow that/.test(told), told);
  const { fix } = findings(film).find(({ kind }) => kind === 'fast');
  ok(/lower rate/.test(fix), fix);
});

test('flows: what goes on by itself is not on its way: it does not count against the calm of a film', () => {
  const kinds = (film) => findings(film).map(({ kind }) => kind);
  ok(kinds(driven((at) => at.run(3000))).includes('share'), 'a run counts');
  same(kinds(driven((at) => at.flow(700))).includes('share'), false);
});

test('flows: a drawing that reads the time is something to look at for a while, as a flow is', () => {
  const lines = (count) =>
    refusalsOf(
      build(() => {
        show(road((s) => 240 * s.t));
        for (let i = 0; i < count; i++) say([`Word ${LONG}`]);
      }),
    );
  same(lines(1), []);
  ok(/nothing changes but what goes on by itself in "road"/.test(lines(4)[0]), lines(4)[0]);
});

test('flows: a heap that grows by itself is another picture, again and again', () => {
  const film = build(() => {
    const many = value(1);
    many.flow(1);
    show(
      custom({
        w: 1200,
        h: 600,
        name: 'heap',
        draw(pen) {
          for (let i = 0; i < many.now; i++)
            pen.circle(30 + 60 * (i % 20), 40 + 60 * Math.floor(i / 20), 24, { fill: 'good' });
        },
      }),
    );
    for (let i = 0; i < 4; i++) say([`Word ${LONG}`]);
  });
  same(refusalsOf(film), []);
});

test('flows: a curve changes with a value that only its rule reads', () => {
  const film = build(() => {
    const high = value(1);
    const plot = axes({ x: [0, 10], y: [0, 10] });
    const curve = plot.curve((x) => (high.now * x) / 2);
    show(plot);
    add(curve);
    for (let i = 0; i < 3; i++) {
      say([`One two `, () => high.to(i % 2 ? 1 : 2), `three four five six seven eight nine.`]);
    }
  });
  same(refusalsOf(film), []);
});

/** Two words of one drawing: the first goes over the second, to `end` px from it. */
const crossing = (end) =>
  build(() => {
    const drawing = custom({
      w: 1200,
      h: 100,
      state: { at: 0 },
      draw(pen, s) {
        pen.text('goes', 50 + (550 + end) * s.at, 50, { size: 'm', align: 'left' });
        pen.text('stands', 600, 50, { size: 'm', align: 'left' });
      },
    });
    show(drawing);
    say`One ${() => drawing.to({ at: 1 })}two three four five six seven eight.`;
  });

test('flows: words of a drawing that pass each other are no mistake, words that stay on each other are', () => {
  same(problemsOf(crossing(500)), []);
  ok(/"goes" and "stands" lie on each other/.test(problemsOf(crossing(10)).join()), 'not told');
});
