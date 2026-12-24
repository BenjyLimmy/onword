// Two charts over the same stretch of x: one stands exactly below the other, and is written by what is measured above.
import { test } from 'node:test';
import { add, axes, col, remove, say, show, value } from 'onword';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { cueAt, middleX, momentsBetween, placeAt } from '../../support/probe.js';
import { seenAt } from '../../support/screen.js';

const WAITS = 'three four five six seven eight nine ten eleven twelve.';

/** Two charts in a column with a dot at 5 in each, and how far the dots are apart from left to right. */
function apart(below) {
  let dots;
  const film = build(() => {
    const charts = [axes({ x: [0, 20], y: [0, 5000] }), axes({ y: [0, 3], ...below })];
    dots = charts.map((ax) => ax.dot(5, 2));
    show(col(...charts), ...dots);
    say`One two ${() => remove(charts[0])}${WAITS}`;
  });
  const middleAt = (dot, t) => {
    const place = placeAt(film, dot, t);
    return middleX({ ...place, w: place.w * place.k });
  };
  return { above: middleAt(dots[0], 0.5) - middleAt(dots[1], 0.5), film, dots, middleAt };
}

test('charts in a column over the same stretch of x have it at the same place, whatever their numbers', () => {
  near(apart({ x: [0, 20] }).above, 0, 0.1);
});

test('charts over another stretch of x keep their own margins', () => {
  ok(Math.abs(apart({ x: [0, 10] }).above) > 100);
});

test('a chart keeps its place from left to right when the one above it goes', () => {
  const { film, dots, middleAt } = apart({ x: [0, 20] });
  near(middleAt(dots[1], film.duration), middleAt(dots[1], 0.5), 0.5);
});

test('a height measured above goes down and stands from the axis up to the dot', () => {
  let tip;
  let low;
  const film = build(() => {
    const now = value(4);
    const up = axes({ x: [0, 10], y: [0, 100] });
    low = axes({ x: [0, 10], y: [0, 50] });
    const way = up.curve((x) => 8 * x);
    const [start, end] = [up.dot(() => now.now - 2, { on: way }), up.dot(now, { on: way })];
    const step = up.step(start, end);
    tip = low.dot(now, 16);
    show(col(up, low), way, start, end, step);
    say`One two ${() => add(tip, { from: step.at('up'), copy: true })}${WAITS}`;
  });
  same(problemsOf(film), []);
  const upright = (t) =>
    seenAt(film, t).filter(
      (item) =>
        item.kind === 'path' && item.x1 - item.x0 < 2 && item.width >= 5 && item.fill !== 'none',
    );
  const start = cueAt(film, 0, 'three');
  const lengths = momentsBetween(start, start + 1.2, 1 / 30).flatMap((t) =>
    upright(t).map((item) => item.y1 - item.y0),
  );
  const place = film.at(film.duration, () => film.place(low));
  ok(
    Math.max(...lengths) > Math.min(...lengths) + 20,
    `it grows on its way: ${lengths.map(Math.round)}`,
  );
  ok(place.k > 0);
});

test('a dot and its curve that come from one height take the same time', () => {
  const film = build(() => {
    const now = value(4);
    const [up, low] = [axes({ x: [0, 10], y: [0, 100] }), axes({ x: [0, 10], y: [0, 50] })];
    const step = up.step(up.dot(2, 16), up.dot(4, 32));
    const pace = low.curve((x) => 4 * x, { from: 2, upTo: now });
    show(col(up, low), step);
    say`One two ${() => add(pace, low.dot(now, { on: pace }), { from: step.at('up'), copy: true })}${WAITS}`;
  });
  const [one, other] = film.flights;
  near(one.d, other.d, 0.01);
  same([one.landed.ends.length, other.landed.ends.length], [4, 4]);
});

test('a way that a step does not have is told', () => {
  const film = build(() => {
    const up = axes({ x: [0, 10], y: [0, 100] });
    const step = up.step(up.dot(2, 20), up.dot(4, 40));
    show(up, step);
    say`One ${() => step.at('down')}two three.`;
  });
  const told = film.problems.map((problem) => `${problem.what}: ${problem.fix}`).join('; ');
  ok(told.includes("no piece 'down': it has 'up', 'across'"), told);
});
