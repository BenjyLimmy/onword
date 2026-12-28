// cells that are counted down the columns, part into two groups with a wall between, and say how many they are.
import { test } from 'node:test';
import { box, cells, col, say, show } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { momentsBetween, placeAt, sameBackwards, textsAt } from '../support/probe.js';
import { expectText } from '../support/problems.js';

const filmOf = (options, ...changes) => {
  let crew;
  let other;
  const film = build(() => {
    crew = cells(44, { rows: 4, count: 'workers', ...options });
    other = box('queue');
    show(col(other, crew));
    for (const change of changes)
      say`one two three four ${() => change(crew)}five six seven eight nine ten eleven.`;
    say`And so it stands for a while.`;
  });
  return { film, crew, other, end: film.duration - 0.1 };
};
const at = (film, crew, t) => crew.kids.map((kid) => placeAt(film, kid, t));
const wallAt = (film, t) =>
  inspect(film.frame(t)).filter(
    ({ kind, stroke, x0, x1, y0, y1 }) =>
      ['line', 'poly', 'path'].includes(kind) && stroke === 'ink' && x1 - x0 < 30 && y1 - y0 > 100,
  );

test('cells rows: they are counted down the columns, so they fill from the left end', () => {
  const { film, crew, end } = filmOf({}, (c) => c.empty().fill(6));
  same(problemsOf(film), []);
  const all = at(film, crew, end);
  for (const i of [0, 1, 2]) {
    near(all[i].x, all[0].x);
    ok(all[i + 1].y > all[i].y, 'one under the other');
  }
  ok(
    all[4].x > all[3].x && Math.abs(all[4].y - all[0].y) < 1,
    'the fifth begins the second column',
  );
});

test('cells part: twelve go apart from the rest, a wall comes between, and each group says how many it is', () => {
  const { film, crew, other, end } = filmOf(
    {},
    (c) => c.part(12),
    (c) => c.part(12, { wall: true }),
  );
  same(problemsOf(film), []);
  const [before, after] = [at(film, crew, 1), at(film, crew, end)];
  near(after[0].w, before[0].w, 0.5, 'as large as before');
  const steps = (all, i, j) => (all[j].x - all[i].x) / all[0].w;
  near(steps(after, 0, 8), steps(before, 0, 8), 0.02, 'the twelve stay together');
  near(steps(after, 12, 43), steps(before, 12, 43), 0.02, 'the others too');
  ok(steps(after, 8, 12) > steps(before, 8, 12) + 1, 'with a gap between');
  same(placeAt(film, other, 1), placeAt(film, other, end), 'and all else stands still');
  const between = film.lines[1].start;
  same(
    [wallAt(film, 1), wallAt(film, between), wallAt(film, end)].map(({ length }) => length),
    [0, 0, 1],
  );
  const [wall] = wallAt(film, end);
  ok(wall.x0 > after[8].x + after[8].w && wall.x1 < after[12].x, 'the wall is in the gap');
  const words = (t) =>
    textsAt(film, t)
      .map(({ text }) => text)
      .filter((text) => /^\d+$|workers/.test(text));
  same(words(1), ['44', 'workers']);
  same(words(end), ['12', 'workers', '32', 'workers']);
  sameBackwards(film);
});

test('cells part: a number never lies on a square or on the wall', () => {
  const { film, crew } = filmOf(
    {},
    (c) => c.part(12, { wall: true }),
    (c) => c.part(null),
  );
  same(problemsOf(film), []);
  for (const t of momentsBetween(0.5, film.duration - 0.1, 1 / 10)) {
    const squares = at(film, crew, t);
    for (const { text, x0, x1, y0, y1, alpha = 1 } of textsAt(film, t).filter(({ text }) =>
      /^\d+$/.test(text),
    )) {
      if (alpha < 0.3) continue;
      for (const one of [
        ...squares,
        ...wallAt(film, t).map((w) => ({ x: w.x0, y: w.y0, w: w.x1 - w.x0, h: w.y1 - w.y0 })),
      ])
        ok(
          Math.max(one.x - x1, x0 - one.x - one.w, one.y - y1, y0 - one.y - one.h) > -6,
          `"${text}" at ${t.toFixed(2)}`,
        );
    }
  }
});

test('cells part: null brings them together again, as they were', () => {
  const { film, crew, end } = filmOf(
    {},
    (c) => c.part(12, { wall: true }),
    (c) => c.part(null),
  );
  same(
    at(film, crew, end).map(({ x }) => Math.round(x)),
    at(film, crew, 1).map(({ x }) => Math.round(x)),
  );
  same(wallAt(film, end).length, 0);
});

test('cells part: columns part as well, and what cannot be is told', () => {
  const { film, crew, end } = filmOf({ rows: undefined, columns: 11, count: undefined }, (c) =>
    c.part(22),
  );
  same(problemsOf(film), []);
  const all = at(film, crew, end);
  ok(all[22].x > all[0].x + all[0].w * 5, 'the second half stands beside the first one');
  near(all[22].y, all[0].y);
  expectText(problemsOf(filmOf({}, (c) => c.part(44)).film)[0], /part\(44\).*44/);
  expectText(problemsOf(filmOf({}, (c) => c.most(4)).film)[0], /most\(4\)/);
});
