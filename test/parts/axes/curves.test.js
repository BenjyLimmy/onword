// Curves on axes: how they are drawn, bend, keep what was drawn, and where their words stand.
import { test } from 'node:test';
import { add, axes, row, say, show, text, value } from 'onword';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { pairsOf } from '../../support/pairs.js';
import { bodyNow, curveNow, plotNow, SQUARE_WINDOW, square } from '../../support/plot.js';
import {
  clearWordsAt,
  cueAt,
  drawnFor,
  middleX,
  momentsBetween,
  placeAt,
  textsAt,
} from '../../support/probe.js';
import { toldBy } from '../../support/told.js';

const PERCENT_WINDOW = { x: [0, 10], y: [0, 100] };
/** Up to 80, straight down at 4, and half the way up again. */
const LOAD = [
  [1, 20],
  [4, 80],
  [4, 0],
  [8, 40],
];

test('curves: a fast one is drawn as finely as it needs, and one that is too fast is told', () => {
  const drawn = (fn) => {
    let curve;
    const film = build(() => {
      const plot = axes({ x: [0, 4 * Math.PI], y: [-1.2, 1.2], ticks: false });
      curve = plot.curve(fn);
      show(plot);
      add(curve);
      say`One two three four.`;
    });
    return { film, high: film.at(film.duration, () => bodyNow(film, curve).h) };
  };
  const wave = drawn(Math.sin);
  const waves = drawn((x) => Math.sin(50 * x)); // one for each of the places it is looked at first

  same(problemsOf(wave.film), []);
  same(problemsOf(waves.film), []);
  near(waves.high, wave.high, 4);
  const { film } = drawn((x) => Math.sin(900 * x));
  film.frame(film.duration); // told where it is drawn
  same(
    film.problems.map((p) => p.what),
    ['curve swings to and fro faster than the screen can show'],
  );
});

test('axes: a curve is drawn while the words are said', () => {
  let line;
  const film = build(() => {
    const ax = axes(SQUARE_WINDOW);
    line = ax.curve((x) => 6 * x);
    show(ax);
    say`Watch ${() => add(line)}it being drawn while all of this is said.`;
  });

  const entrance = line.seen.keys.at(-1);
  near(entrance.d, film.lines[0].end - entrance.t, 0.15, 'as long as the words');
});

test('axes: a curve is drawn as far as its value, and a dot at that value is at its end', () => {
  let trip;
  let car;
  const seconds = value(0);
  const film = build(() => {
    const ax = axes(SQUARE_WINDOW);
    trip = ax.curve(square, { upTo: seconds });
    car = ax.dot(seconds);
    show(ax);
    const drive = () => {
      add(trip, car);
      seconds.run(6);
    };
    say`A car ${drive}goes on and on for quite some time here.`;
  });

  for (const t of momentsBetween(cueAt(film, 0, 'goes') + 0.5, film.duration - 1.6)) {
    if (film.at(t, () => seconds.now) <= 0.1) continue; // too short to be measured
    const { x, w } = film.at(t, () => bodyNow(film, trip));
    const plot = placeAt(film, trip, t);
    const end = plot.x + (x + w) * plot.k;
    near(end, middleX(placeAt(film, car, t)), 0.6, `the end of the curve at ${t}`);
  }
});

test('axes: a curve keeps what was drawn when its value goes back; keep: false takes it along', () => {
  const SLACK_PX = 45;
  const cases = [
    { options: {}, end: 9 },
    { options: { keep: false }, end: 2 },
  ];
  for (const { options, end } of cases) {
    let curve;
    const film = build(() => {
      const level = value(0);
      const ax = axes(PERCENT_WINDOW);
      curve = ax.curve(square, { upTo: level, ...options });
      show(ax);
      add(curve);
      say`One ${() => level.to(9)}two three four. Five ${() => level.to(2)}six seven eight.`;
    });

    same(problemsOf(film), []);
    const [drawnTo, expected] = film.at(film.duration, () => [
      curveNow(film, curve).hi,
      plotNow(film, curve.home.parent).toX(end),
    ]);
    ok(
      Math.abs(drawnTo - expected) < SLACK_PX,
      `${JSON.stringify(options)}: drawn to ${drawnTo}, not to ${expected}`,
    );
  }
});

test('axes: a curve bends while the words about it are said, the old one stays faint until the next picture', () => {
  let curve;
  const film = build(() => {
    const ax = axes(SQUARE_WINDOW);
    curve = ax.curve((x) => x);
    show(ax);
    add(curve);
    say`It bends ${() => curve.to((x) => 30 - x)}now and stays there for a while.`;
    const other = text('other');
    say`Then ${() => show(row(ax, other))}something else comes along.`;
  });

  const { t: bends, d } = curve.tracks.fn.keys.at(-1);
  ok(d > 1.5, `it bends in ${d} s`);
  const heightAt2 = (t) => film.at(t, () => curve.read().fn(2));
  near(heightAt2(bends + d / 2), 15, 1e-9, 'half way');
  near(heightAt2(bends + d), 28, 1e-9);

  const linesAt = (t) => drawnFor(film, curve, t).length;
  same(
    [bends - 0.1, bends + d + 0.1, film.duration - 0.1].map(linesAt),
    [1, 2, 1],
    'lines before, after and in the next picture:',
  );
});

test('axes: a curve through points runs straight from one to the next, from the first to the last', () => {
  let curve;
  const film = build(() => {
    const ax = axes(PERCENT_WINDOW);
    curve = ax.curve(LOAD);
    show(ax);
    say`one ${() => add(curve)}two three`;
  });

  same(problemsOf(film), []);
  film.at(film.duration, () => {
    const { toX, toY } = plotNow(film, curve.home.parent);
    const { f, lo, hi } = curveNow(film, curve);
    near(lo, toX(1), 0.5, 'from');
    near(hi, toX(8), 0.5, 'to');
    near(f(toX(2.5)), toY(50), 0.5, 'half way between two points');
  });
});

test('axes: a curve and a level wear their names', () => {
  const film = build(() => {
    const ax = axes(PERCENT_WINDOW);
    const load = ax.curve(LOAD, { label: 'load' });
    const most = ax.level(90, 'the most', { as: 'good' });
    show(ax);
    say`one ${() => add(load, most)}two three`;
  });

  same(problemsOf(film), []);
  const words = clearWordsAt(film, film.duration);
  ok(words.includes('the most') && words.includes('load'), `only ${words}`);
});

test('axes: a point without a height, a curve that is a word and a level that is one are told', () => {
  const film = build(() => {
    const ax = axes(PERCENT_WINDOW);
    ax.curve([[1, 2], [3]]);
    ax.curve('up');
    ax.level('high');
    show(ax);
    say`one`;
  });

  const told = toldBy(film);
  ok(told.length >= 3, `only ${told.join(' | ')}`);
});

test('axes: a piece that is made and never shown is told', () => {
  const film = build(() => {
    const ax = axes(SQUARE_WINDOW);
    const curve = ax.curve((x) => x);
    const start = ax.dot(1);
    ax.dot(2);
    show(ax, curve, ax.line(start, [3, 3]));
    say`One is forgotten.`;
  });

  same(problemsOf(film), ['dot "2" is made and never shown']);
});

test('axes: the words of curves lie on no curve and on no other words, and come when their line has come there', () => {
  const LETTER_EDGE = 0.1; // of its size a letter leaves so much free above and below
  const ROWS_OVERLAP_PX = 8;
  const LOOK_EVERY_PX = 6;
  let ax;
  let curves;
  const film = build(() => {
    ax = axes({ x: [0, 30], y: [0, 220] });
    const now = value(0);
    const answers = (x) => (x >= 10 && x < 15 ? 20 : 100);
    const asksAgain = (x) => (x < 10 ? 50 : Math.min(200, 50 + (x - 10) * 30));
    curves = [
      ax.curve(answers, { upTo: now, label: 'server can answer' }),
      ax.curve(() => 50, { upTo: () => Math.min(10, now.now), label: 'phones ask', as: 'good' }),
      ax.curve(asksAgain, { from: 10, upTo: now, label: 'phones ask again', as: 'bad' }),
    ];
    show(ax);
    add(...curves);
    say`one ${() => now.run(9)}two three four five six seven.`;
    say`one ${() => now.run(30)}two three four five six seven eight nine ten.`;
  });

  same(problemsOf(film), []);
  const names = curves.map((curve) => curve.text);

  const xsBetween = (from, to) =>
    Array.from(
      { length: Math.ceil((to - from) / LOOK_EVERY_PX) },
      (_, i) => from + i * LOOK_EVERY_PX,
    );
  /** The heights of a curve over the width of a text, in px of the frame. */
  const heightsOver = (label, curve) => {
    const place = film.place(ax);
    const { f, lo, hi } = curveNow(film, curve);
    const from = Math.max(lo, (label.x0 - place.x) / place.k);
    const to = Math.min(hi, (label.x1 - place.x) / place.k);
    return xsBetween(from, to).map((x) => place.y + f(x) * place.k);
  };
  const runsThrough = (y, label) =>
    y >= label.y0 + label.size * LETTER_EDGE && y <= label.y1 - label.size * LETTER_EDGE;
  const apart = (one, other) =>
    one.x1 < other.x0 ||
    other.x1 < one.x0 ||
    one.y1 < other.y0 + ROWS_OVERLAP_PX ||
    other.y1 < one.y0 + ROWS_OVERLAP_PX;

  for (const t of momentsBetween(0, film.duration, 0.25)) {
    const labels = textsAt(film, t).filter((item) => names.includes(item.text) && item.alpha > 0.3);
    for (const label of labels)
      for (const curve of curves)
        for (const y of film.at(t, () => heightsOver(label, curve)))
          ok(!runsThrough(y, label), `"${curve.text}" runs through "${label.text}" at ${t}`);
    for (const [one, other] of pairsOf(labels))
      ok(apart(one, other), `${one.text} lies on ${other.text}`);
  }

  const atTheEnd = clearWordsAt(film, film.duration);
  same(
    names.filter((name) => atTheEnd.includes(name)),
    names,
  );
});

test('axes: of two curves that lie on each other both colours are seen', () => {
  let first;
  let second;
  const film = build(() => {
    const ax = axes(PERCENT_WINDOW);
    first = ax.curve((x) => Math.min(50, 10 * x), { as: 'good' });
    second = ax.curve((x) => 10 * x, { as: 'bad' });
    show(ax);
    add(first, second);
    say`one two`;
  });

  same(problemsOf(film), []);
  ok(first.liesOver.includes(second), 'the first is not wider where the second lies on it');
});

test('axes: the rim of a curve under another one is thin, and is not there while one of them moves', () => {
  let below;
  const film = build(() => {
    const ax = axes({ x: [0, 10], y: [0, 10] });
    below = ax.curve((x) => x / 2);
    const above = ax.curve((x) => 5 - x / 2, { as: 'bad' });
    show(ax, below, above);
    say`one two ${() => above.to((x) => x / 2)}three four five.`;
  });
  const rimsAt = (t) =>
    drawnFor(film, below, t)
      .filter((item) => item.kind === 'path' && item.alpha > 0.02)
      .map((item) => [item.stroke, item.width]);

  const [[line]] = rimsAt(0.1);
  same(line, 'ink');
  const end = film.cues[0].t + 1.2;
  same(
    momentsBetween(film.cues[0].t, end, 0.1).filter((t) => rimsAt(t).length > 1),
    [],
  );
  const [[stroke, width], [, own]] = rimsAt(film.duration);
  same(stroke, 'faint');
  ok(width > own && width <= own + 6, `${width} px under ${own} px`);
});

test('axes: the words of a curve through points stay on it while it bends into another one', () => {
  let curve;
  const film = build(() => {
    const t = value(5);
    const plot = axes({ x: [0, 65], y: [0, 350] });
    const from = [
      [5, 100],
      [5.2, 300],
      [65, 300],
    ];
    curve = plot.curve(from, { upTo: t, label: 'what comes' });
    show(plot);
    add(curve);
    say`One ${() => t.run(65)}two three four five six seven.`;
    say`One ${() =>
      curve.to([
        [5, 100],
        [6, 100],
        [65, 100],
      ])}two three four five six seven.`;
  });
  const { t, d } = curve.tracks.fn.keys.at(-1);
  for (let i = 1; i < 40; i++) film.frame(t + (d * i) / 40);
  same(film.problems, []);
});
