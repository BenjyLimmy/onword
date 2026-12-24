// The part `formula`: what moves and what stands still while its terms or its numbers change.
import { test } from 'node:test';
import { formula, say, show, value } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { formulaAt } from '../support/formula.js';
import { pairsOf } from '../support/pairs.js';
import { cueAt, momentsBetween, placeAt, textsAt, wordStart } from '../support/probe.js';

const FRAME_MIDDLE_X = 960;

/** The middle between the left and the right end of all these texts. */
const middleOf = (texts) =>
  (Math.min(...texts.map((item) => item.x0)) + Math.max(...texts.map((item) => item.x1))) / 2;

test('formula: what stays glides, what stands still does not move at all', () => {
  const FASTEST_PX = 14; // from one frame to the next
  let equation;
  let bar;
  let nine;
  const film = build(() => {
    equation = formula('(25 - 9) / (5 - 3)', { size: 'm' });
    show(equation);
    bar = equation.kids.find((term) => term.now.token.kind === 'bar');
    nine = equation.at('9');
    say`It makes ${() => equation.to('(25 - 9) / (5 - 3) = 8')}eight. And ${() => equation.to('8 = (25 - 9) / (5 - 3)')}round.`;
  });

  same(problemsOf(film), []);
  const grows = cueAt(film, 0, 'eight');
  for (const term of [bar, nine]) {
    const before = placeAt(film, term, grows - 0.01);
    for (const t of momentsBetween(grows, grows + 0.75)) {
      const now = placeAt(film, term, t);
      near(now.x, before.x, 0.05, 'the fraction');
      near(now.y, before.y, 0.05, 'the fraction');
    }
  }
  same(
    equation.kids.includes(nine) && equation.kids.includes(bar),
    true,
    'the same things all along',
  );

  const turns = wordStart(film, 0, 'round');
  const [first, ...path] = momentsBetween(turns, turns + 1.2).map((t) => placeAt(film, nine, t));
  let before = first;
  for (const now of path) {
    ok(Math.hypot(now.x - before.x, now.y - before.y) < FASTEST_PX, 'the 9 jumps');
    before = now;
  }
  const oldPlace = placeAt(film, nine, grows - 0.01);
  ok(before.x > oldPlace.x + 40, 'it did not go to its new place');
});

test('formula: while it changes nothing is printed over a sign, and a number changes in its place', () => {
  const OVERLAP_X_PX = 7;
  const OVERLAP_Y_PX = 10;
  const film = build(() => {
    const sum = formula('3 + 3 + 1 = 7');
    show(sum);
    say`one ${() => sum.to('4 + 4 + 1')}two three ${() => sum.to('4 + 4 + 1 = 9')}four five ${() => sum.to('1 + 3 = 2^2')}six seven eight ${() => sum.to('1 + 3 + 5 = 3^2')}nine ten eleven.`;
  });

  same(problemsOf(film), []);
  for (const t of momentsBetween(0, film.duration, 0.04)) {
    const seen = textsAt(film, t).filter((item) => item.alpha > 0.15);
    for (const [a, b] of pairsOf(seen)) {
      const across = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
      const down = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      ok(
        across < OVERLAP_X_PX || down < OVERLAP_Y_PX,
        `${a.text} lies on ${b.text} by ${across.toFixed(0)} px at ${t.toFixed(2)}`,
      );
    }
  }
});

test('formula: a form that has become much longer or shorter stands in the middle', () => {
  const film = build(() => {
    const equation = formula('(25 - 9) / (5 - 3)');
    show(equation);
    say`one ${() => equation.to('(25 - 9) / (5 - 3) = 8 + 1 + 2 + 3')}two three.`;
    say`one ${() => equation.to('6')}four five six.`;
  });

  for (const t of [0.2, film.cues[1].t, film.duration]) {
    const seen = textsAt(film, t).filter((item) => item.alpha > 0.5);
    near(middleOf(seen), FRAME_MIDDLE_X, 100, `at ${t}`);
  }
});

test('formula: one that is written term by term stays where it began, and whole it stands in the middle', () => {
  let one;
  const film = build(() => {
    const sum = formula('3');
    show(sum);
    one = sum.at('3');
    say`Three ${() => sum.to('3 + 3')}and three ${() => sum.to('3 + 3 + 1')}and one ${() => sum.to('3 + 3 + 1 = 7')}make seven here.`;
  });

  same(problemsOf(film), []);
  const { x } = placeAt(film, one, 0.1);
  for (const t of momentsBetween(0.1, film.duration, 1 / 30))
    near(placeAt(film, one, t).x, x, 0.01, `the first three at ${t.toFixed(2)}`);
  near(middleOf(textsAt(film, film.duration)), FRAME_MIDDLE_X, 30, 'whole');
});

test('formula: the numbers of a value keep their digits and stand still at their sign while they change', () => {
  let equation;
  const level = value(5);
  const film = build(() => {
    equation = formula('(up - 9) / (at - 3)', { up: () => level.now ** 2, at: level });
    show(equation);
    say`It goes ${() => level.to(3.1)}down quite slowly while we talk.`;
  });

  same(problemsOf(film), []);
  same(formulaAt(film, equation, 0), '25.00−95.0−3');
  same(formulaAt(film, equation, film.duration - 0.1), '9.61−93.1−3');

  const starts = cueAt(film, 0, 'down') + 0.1;
  const [, ends] = level.changes[0];
  const minus = equation.kids.find((term) => term.text === '−');
  const { x } = placeAt(film, minus, starts);
  for (const t of momentsBetween(starts, ends - 0.85)) {
    near(placeAt(film, minus, t).x, x, 0.01, 'the minus');
    const now = formulaAt(film, equation, t);
    ok(/^\d+\.\d\d−9\d\.\d−3$/.test(now), now);
  }
});

/** The left edges of the minus and the equals sign. */
const signsAt = (film, t) =>
  textsAt(film, t)
    .filter((item) => /[−=]/.test(item.text))
    .map((item) => item.x0);

function signsStandStill(film, moments) {
  const before = signsAt(film, moments[0]);
  for (const t of moments)
    for (const [i, x] of signsAt(film, t).entries())
      near(x, before[i], 0.01, `sign ${i} at ${t.toFixed(2)}`);
}

test('formula: the signs stand still while the numbers beside them change, whatever comes', () => {
  const a = value(8);
  const b = value(3);
  const film = build(() => {
    show(formula('a - b = c', { a, b, c: () => a.now - b.now }));
    say`One ${() => a.to(12)}two three ${() => b.to(1)}four five ${() => a.to(9)}six seven eight.`;
  });

  same(problemsOf(film), []);
  same(signsAt(film, 0).length, 2);
  signsStandStill(film, momentsBetween(0, film.duration, 1 / 30));
});

test('formula: after a number has grown much longer the signs stand still again', () => {
  const GROWS_S = 0.9;
  const a = value(8);
  const b = value(3);
  const film = build(() => {
    show(formula('a - b = c', { a, b, c: () => a.now - b.now }));
    say`One ${() => a.to(12000)}two three ${() => a.to(40)}four five ${() => a.to(700)}six seven eight.`;
  });

  const changes = a.track.keys.filter((key) => key.d);
  const last = changes.at(-1);
  signsStandStill(film, momentsBetween(changes[0].t + GROWS_S, last.t + last.d - 0.25, 1 / 30));
});
