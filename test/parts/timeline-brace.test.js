// timeline: a brace over a stretch of a row, signs under its bars, several bars in one row, and one that goes on after the axis.
import { test } from 'node:test';
import { say, show, timeline } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { clearWordsAt, placeAt, sameBackwards, textsAt } from '../support/probe.js';
import { expectText } from '../support/problems.js';

const rows = {
  '3 min': {
    bars: [
      [0, 1.2, 'A'],
      [3, 8, 'B'],
    ],
    brace: [0, 3, 'lent for 3 min'],
    signs: [0, 0.5, 1],
  },
  '1 min': {
    bars: [
      [0, 0.9, 'A'],
      [1, 5, 'B'],
    ],
    brace: [0, 1, '1 min'],
  },
};
const filmOf = (things, options, change = () => {}) => {
  let made;
  const film = build(() => {
    made = timeline(things, options);
    show(made);
    say`Now ${() => change(made)}it goes on for so many words that all of it is over by now.`;
    say`And it stands for a while.`;
  });
  return { film, time: made, end: film.duration - 0.1 };
};
const axis = { from: 0, to: 6, unit: 'min' };
const dotsAt = (film, t) =>
  inspect(film.frame(t)).filter(
    ({ kind, fill, x0, x1 }) => kind === 'circle' && fill === 'ink' && x1 - x0 < 40,
  );

test('timeline brace: it stands over its stretch, with its words, and nothing lies on them', () => {
  const { film, time, end } = filmOf(rows, axis);
  same(problemsOf(film), []);
  const brace = placeAt(film, time.at(['3 min', 'lent for 3 min']), end);
  const [a, b] = [1, 2].map((n) => placeAt(film, time.at(['3 min', n]), end));
  near(brace.x, a.x, 8);
  near(brace.x + brace.w, b.x, 8);
  ok(brace.y + brace.h <= a.y + 1 && a.y - brace.y - brace.h < 40, 'right over the bar');
  const clear = clearWordsAt(film, end);
  // the shorter row has the name of its brace
  same(
    ['lent for 3 min', '1 min'].map((one) => clear.filter((word) => word === one).length),
    [1, 2],
  );
  const words = textsAt(film, end);
  for (const [i, one] of words.entries())
    for (const other of words.slice(i + 1))
      ok(
        Math.max(one.x0 - other.x1, other.x0 - one.x1, one.y0 - other.y1, other.y0 - one.y1) > -14,
        `"${one.text}" and "${other.text}"`,
      );
});

test('timeline signs: each is there when the time has come to it', () => {
  const { film, end } = filmOf({ row: rows['3 min'] }, { ...axis, now: 0 }, (m) =>
    m.to({ now: 0.7 }),
  );
  same(problemsOf(film), []);
  same([dotsAt(film, 0.5).length, dotsAt(film, end).length], [1, 2]);
  same(dotsAt(filmOf({ row: rows['3 min'] }, axis).film, 1).length, 3);
  sameBackwards(film);
});

test('timeline brace: a renewed one goes on to its new end, and null takes it away', () => {
  const { film, time, end } = filmOf({ row: rows['3 min'] }, axis, (m) =>
    m.to({ row: { brace: [1, 4, 'lent again'] } }),
  );
  same(problemsOf(film), []);
  const [before, after] = [1, end].map((t) =>
    placeAt(
      film,
      time.at('row').kids.find(({ def }) => /brace/.test(def.name)),
      t,
    ),
  );
  near(after.w, before.w, 1);
  ok(after.x > before.x + 100, 'it has gone on');
  const gone = filmOf({ row: rows['3 min'] }, axis, (m) =>
    m.to({ row: { brace: null, signs: null } }),
  );
  ok(!textsAt(gone.film, gone.end).some(({ text }) => text === 'lent for 3 min'), 'it is gone');
  same(dotsAt(gone.film, gone.end).length, 0);
});

test('timeline: a row takes several bars, and one that goes on after the axis has no end', () => {
  const { film, time, end } = filmOf(rows, axis);
  const [a, b] = [1, 2].map((n) => placeAt(film, time.at(['3 min', n]), end));
  near(a.y, b.y);
  const fading = inspect(film.frame(end)).filter(
    ({ kind, alpha = 1, x1 }) => kind === 'rect' && alpha < 0.9 && x1 > b.x + b.w - 80,
  );
  ok(fading.length > 5, 'its last px fade');
});

test('timeline brace: what is no stretch and no moment is told', () => {
  const told = (row) => {
    const [{ what, fix }] = filmOf({ row: { bars: [0, 3], ...row } }, axis).film.problems;
    return `${what} ${fix}`;
  };
  expectText(told({ brace: 'lent' }), /the brace of 'row'.*'lent'.*brace: \[0, 3, 'words'\]/);
  expectText(told({ signs: 3 }), /the signs of 'row'.*signs: \[0, 1, 2\]/);
});
