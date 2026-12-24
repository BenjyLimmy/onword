// What stands on a curve: dots, lines and tangents, steps, spans and areas that follow a value.
import { test } from 'node:test';
import { add, axes, formula, row, say, show, value } from 'onword';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { bodyNow, plotNow, SQUARE_WINDOW, square } from '../../support/plot.js';
import {
  clearWordsAt,
  middle,
  momentsBetween,
  placeAt,
  textsAt,
  wordsAt,
} from '../../support/probe.js';
import { expectAmong } from '../../support/problems.js';

const PERCENT_WINDOW = { x: [0, 100], y: [0, 100] };

/** The two ends of a line in px of the plot: [x, y, x, y]. */
const endsAt = (film, line, t) =>
  film.at(t, () => {
    const { a, b } = line.endsNow(plotNow(film, line.home.parent));
    return [...a, ...b];
  });

test('axes: a dot, the line, the step and a sum driven by one value agree at every frame', () => {
  let ax;
  let second;
  let chord;
  let step;
  const gap = value(2);
  const film = build(() => {
    ax = axes(SQUARE_WINDOW);
    const curve = ax.curve(square);
    const first = ax.dot(3);
    second = ax.dot(() => first.x + gap.now);
    chord = ax.line(first, second);
    step = ax.step(first, second);
    const work = formula('(up - 9) / (at - 3) = slope', {
      up: () => second.y,
      at: () => second.x,
      slope: () => chord.slope,
    });
    show(row(ax, work));
    add(curve, first, second, chord, step);
    say`Bring it closer ${() => gap.run(0)}until nothing is left between the two of them.`;
  });

  same(problemsOf(film), []);
  for (const t of momentsBetween(0, film.duration)) {
    const [dotX, dotY] = middle(placeAt(film, second, t));
    const frame = placeAt(film, ax, t);
    film.at(t, () => {
      const apart = gap.now;
      near(second.y, (3 + apart) ** 2, 1e-9, 'the dot rides the curve');
      near(chord.slope, 6 + apart, 1e-3, `slope at gap ${apart}`);
      near(step.up, 6 * apart + apart ** 2, 1e-9, 'the step');

      const { x0, x1, y0, y1 } = ax.s;
      const plotX = x0 + ((3 + apart) / 6) * (x1 - x0);
      const plotY = y0 - ((3 + apart) ** 2 / 36) * (y0 - y1);
      near(dotX, frame.x + plotX * frame.k, 0.01, 'x on screen');
      near(dotY, frame.y + plotY * frame.k, 0.01, 'y on screen');
    });
  }
  const slopeAtLast = film.at(film.duration - 0.1, () => chord.slope);
  near(slopeAtLast, 6, 1e-6, 'the tangent');
});

test('axes: the line through two dots turns into the tangent without a jump', () => {
  const JUMP_PX = 12;
  let first;
  let chord;
  const gap = value(3);
  const film = build(() => {
    const ax = axes(SQUARE_WINDOW);
    ax.curve(square);
    first = ax.dot(3);
    const second = ax.dot(() => 3 + gap.now);
    chord = ax.line(first, second);
    show(ax);
    add(first, second, chord);
    say`Shrink ${() => gap.run(0)}it slowly down to nothing at all.`;
  });

  let before;
  for (const t of momentsBetween(0.5, film.duration)) {
    const ends = endsAt(film, chord, t);
    before ??= ends;
    const moved = Math.hypot(...ends.map((px, i) => px - before[i]));
    ok(moved < JUMP_PX, `the line jumps at ${t}`);
    before = ends;
    ok(placeAt(film, first, t).x > 0, 'the dot is not in the picture');
  }
});

test('axes: while its slope stands, a line stands still at the end that nothing moves', () => {
  let flat;
  const gap = value(3);
  const film = build(() => {
    const ax = axes(SQUARE_WINDOW);
    ax.curve(() => 4);
    const rider = ax.dot(() => 2 + gap.now);
    flat = ax.line([1, 4], rider);
    show(ax);
    add(flat);
    say`Shrink ${() => gap.run(0)}it slowly down to nothing at all.`;
  });

  const leftEnd = (t) =>
    endsAt(film, flat, t)
      .slice(0, 2)
      .map((px) => px.toFixed(6));
  const first = leftEnd(0.5);
  for (const t of momentsBetween(0.5, film.duration)) same(leftEnd(t), first, `at ${t}`);
});

test('axes: a dot stays on its curve while that bends, and its number with it', () => {
  let dot;
  let curve;
  const film = build(() => {
    const ax = axes({ x: [0, 300], y: [0, 100], yUnit: '%' });
    curve = ax.curve((n) => 100 * (1 - 0.99 ** n));
    dot = ax.dot(100, { show: 'y', digits: 0 });
    show(ax);
    add(curve, dot);
    say`The curve ${() => curve.to((n) => 100 * (1 - 0.9999 ** n))}drops, and the page is slow one time in a hundred.`;
  });

  same(problemsOf(film), []);
  for (const t of momentsBetween(0.5, film.duration, 0.05))
    film.at(t, () => near(dot.y, curve.read().fn(100), 1e-9));

  const [early, late] = [0.6, film.duration - 0.1].map((t) => wordsAt(film, t));
  ok(early.includes('63%') && late.includes('1%'), `its number: ${early}, then ${late}`);
});

test('axes: steps([a, b, c]) makes a step from each to the next', () => {
  let steps;
  const film = build(() => {
    const ax = axes(PERCENT_WINDOW);
    const curve = ax.curve((x) => x);
    show(ax, curve);
    steps = ax.steps([50, 75, 87.5], { across: false, up: false });
    say`One two three. Four five. ${() => add(steps)}Six seven eight nine ten.`;
  });

  same(problemsOf(film), []);
  same([...steps].length, 2);
});

test('axes: steps without a curve to go along are told', () => {
  const film = build(() => {
    const ax = axes({ x: [0, 9], y: [0, 9] });
    show(ax);
    ax.steps([1, 2]);
    say`One.`;
  });

  expectAmong(problemsOf(film), /steps go along a curve/);
});

test('axes: a span follows its value and keeps its words while there is room', () => {
  const film = build(() => {
    const level = value(50);
    const ax = axes(PERCENT_WINDOW);
    const curve = ax.curve((x) => x);
    show(ax, curve);
    const free = ax.span(level, 100, { label: 'free' });
    say`One ${() => add(free)}two three. ${() => level.to(99.5)}Four five. Six seven eight nine ten.`;
  });

  same(problemsOf(film), []);
  ok(clearWordsAt(film, film.cues[1].t - 0.05).includes('free'), 'its words are not there');
  ok(!clearWordsAt(film, film.duration).includes('free'), 'there is no room for its words');
});

test('axes: the number beside a way up lies neither on its line nor outside the window', () => {
  const BEYOND_THE_END_PX = 6;
  for (const to of [3, 5, 5.6, 5.9]) {
    let ax;
    const film = build(() => {
      ax = axes({ ...SQUARE_WINDOW, yUnit: 'm' });
      const curve = ax.curve(square);
      const start = ax.dot(1);
      const end = ax.dot(to);
      show(ax);
      add(curve, start, end, ax.step(start, end, { up: 'so high' }));
      say`one two three four`;
    });

    const label = textsAt(film, film.duration).find((item) => item.text === 'so high');
    ok(label && label.alpha > 0.9, `it is not there at ${to}`);
    film.at(film.duration, () => {
      const { toX, x1 } = plotNow(film, ax);
      const { x, k } = film.place(ax);
      const line = x + toX(to) * k;
      const edge = x + x1 * k;
      ok(label.x1 < line || label.x0 > line, `on its line at ${to}`);
      ok(label.x1 <= edge + BEYOND_THE_END_PX, `cut off at ${to}: ${label.x1} of ${edge}`);
    });
  }
});

test('axes: the area under a curve is its integral, at every frame', () => {
  let area;
  const level = value(0);
  const film = build(() => {
    const ax = axes(SQUARE_WINDOW);
    ax.curve(square);
    area = ax.area(0, level, { show: 'total' });
    show(ax);
    add(area);
    say`Fill it ${() => level.run(6)}all the way to the end.`;
  });

  for (const t of momentsBetween(0, film.duration, 0.1))
    film.at(t, () => near(area.total, level.now ** 3 / 3, 1e-6));
  ok(wordsAt(film, film.duration - 0.1).includes('72'), 'its size is not written in it');
});

test('axes: an area may lie between two curves', () => {
  let area;
  const film = build(() => {
    const ax = axes({ x: [0, 10], y: [0, 100] });
    const lower = ax.curve((x) => Math.min(50, 10 * x), { as: 'good' });
    const upper = ax.curve((x) => 10 * x, { as: 'bad' });
    area = ax.area(5, 10, { under: upper, over: lower });
    show(ax);
    add(lower, upper, area);
    say`one two`;
  });

  same(problemsOf(film), []);
  film.at(1, () => {
    const { h } = bodyNow(film, area);
    const whole = area.home.parent.s.h;
    ok(h > 20 && h < 0.6 * whole, `it does not end at the lower curve: ${h} of ${whole}`);
  });
});
