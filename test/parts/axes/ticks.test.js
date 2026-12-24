// The numbers and the units on axes.
import { test } from 'node:test';
import { axes, row, say, show } from 'onword';
import { marksShown } from '../../../src/parts/axes/tick-verbs.js';
import { ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { square } from '../../support/plot.js';
import { clearWordsAt, drawnFor, momentsBetween, placeAt, textsAt } from '../../support/probe.js';

test('axes: at rest an axis has 3 to 6 round numbers, and they never lie on each other', () => {
  const windows = [
    { x: [0, 6], y: [0, 36] },
    { x: [0, 5], y: [0, 25] },
    { x: [-3, 3], y: [-1, 1] },
    { x: [0, 100], y: [0, 250000] },
    { x: [2.95, 3.2], y: [8.6, 10.1] },
    { x: [0, 1], y: [0, 0.07] },
  ];
  for (const window of windows) {
    let ax;
    const film = build(() => {
      ax = axes(window);
      show(ax);
      say`Nothing else.`;
    });

    for (const name of ['x', 'y']) {
      const [from, to] = window[name];
      const marks = film.at(1, () => {
        film.frame(1);
        return marksShown(ax, ax.s, name);
      });
      const numbers = marks.map((mark) => mark.v);
      ok(numbers.length >= 3 && numbers.length <= 6, `${name} from ${from} to ${to}: ${numbers}`);
      ok(
        marks.every((mark) => mark.a === 1 && mark.v >= from - 1e-9 && mark.v <= to + 1e-9),
        `${name} from ${from} to ${to}: a number is pale or outside: ${numbers}`,
      );
    }
    same(problemsOf(film), []);
  }
});

test("axes: ticks may be off, or the author's own", () => {
  const numbersWith = (options) => {
    const film = build(() => {
      show(axes({ x: [0, 10], y: [0, 100], ...options }));
      say`one two`;
    });
    same(problemsOf(film), []);
    return clearWordsAt(film, 0.5);
  };

  same(numbersWith({ ticks: false }), []);
  same(numbersWith({ xTicks: false, yTicks: [0, 50, 100] }).sort(), ['0', '100', '50']);
  ok(
    numbersWith({ yTicks: false, xTicks: { 5: 'crash' } }).join() === 'crash',
    'a word in place of a number is not alone',
  );
});

test("axes: the unit stands on ticks of the author's own, also at 0 where the other axis has another unit", () => {
  const film = build(() => {
    show(
      axes({
        x: [0, 100],
        y: [0, 10],
        xUnit: '%',
        yUnit: 'min',
        yLabel: 'wait',
        xTicks: [0, 50, 100],
      }),
    );
    say`One.`;
  });

  same(problemsOf(film), []);
  const words = clearWordsAt(film, 0.8);
  for (const tick of ['0%', '50%', '100%']) ok(words.includes(tick), `no ${tick} in ${words}`);
});

test('axes: the same picture in another unit: numbers change, the curve and the dot stand still', () => {
  const SLACK_PX = 3;
  let ax;
  let dot;
  const film = build(() => {
    ax = axes({ x: [0, 10], y: [0, 100], yUnit: 'min', yLabel: 'wait' });
    dot = ax.dot(5, { on: ax.curve(square) });
    show(ax, dot);
    say`One two ${() => ax.to({ yTimes: 60, yUnit: 's' })}three four five six.`;
  });

  same(problemsOf(film), []);
  const changes = film.cues.at(-1).t;
  const before = placeAt(film, dot, changes - 0.1);
  for (const t of momentsBetween(changes, changes + 1, 0.05)) {
    const now = placeAt(film, dot, t);
    ok(Math.abs(now.y - before.y) < SLACK_PX, `the dot moves at ${t}: ${before.y} ${now.y}`);
  }

  const minutes = clearWordsAt(film, changes - 0.1);
  const seconds = clearWordsAt(film, film.duration);
  ok(minutes.includes('100') && !minutes.includes('6000'), `in minutes: ${minutes}`);
  ok(
    seconds.some((word) => /^6[, ]?000$/.test(word)) &&
      seconds.some((word) => word.includes('(s)')),
    `in seconds: ${seconds}`,
  );
});

test('axes: two charts side by side have ticks of 36 px or more, fewer of them, and say their unit', () => {
  const LEAST_PX = 35.9;
  const BETWEEN_TICKS_PX = 10;
  const film = build(() => {
    const time = { x: [0, 10], xLabel: 'time since the start', xUnit: 's' };
    const memory = axes({ ...time, y: [0, 1.4], yLabel: 'memory', yUnit: 'Gi' });
    const processor = axes({ ...time, y: [0, 1100], yLabel: 'processor', yUnit: 'millicores' });
    show(row(memory, processor));
    say`one two`;
  });

  const texts = textsAt(film, 0.5);
  const ticks = texts.filter((item) => /^[\d.]+$/.test(item.text));
  ok(ticks.length > 8, 'there are no ticks');
  for (const { text, size } of texts) ok(size >= LEAST_PX, `${text} is ${size} px`);

  const words = clearWordsAt(film, 0.5);
  ok(
    words.includes('memory (Gi)') &&
      words.includes('processor (millicores)') &&
      words.filter((word) => word === 'time since the start (s)').length === 2,
    `the units: ${words}`,
  );

  const lowest = ticks.at(-1).y0;
  const underTheAxes = ticks
    .filter((tick) => Math.abs(tick.y0 - lowest) < 2)
    .sort((left, right) => left.x0 - right.x0);
  for (const [i, tick] of underTheAxes.slice(1).entries()) {
    const left = underTheAxes[i];
    ok(tick.x0 > left.x1 + BETWEEN_TICKS_PX, `${left.text} and ${tick.text} touch`);
  }
});

test("axes: frame: 'ground' leaves one line, the one below; another word is told", () => {
  const linesOf = (options) => {
    let ax;
    const film = build(() => {
      ax = axes({ x: [-2, 6], y: [-1, 6], ticks: false, ...options });
      show(ax);
      say`One two three.`;
    });
    return { film, lines: drawnFor(film, ax, 0.5).filter((item) => item.kind === 'path') };
  };
  const { film, lines } = linesOf({ frame: 'ground' });
  same(problemsOf(film), []);
  same(lines.length, 1);
  ok(lines[0].x1 - lines[0].x0 > 100 && lines[0].y1 - lines[0].y0 < 10, 'it is no level line');
  same(linesOf({}).lines.length, 3);
  same(problemsOf(linesOf({ frame: false }).film), ['frame: false']);
});
