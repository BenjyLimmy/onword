// board: a plate that holds what is no card: a drawing, cells, a bar, words, code.
import { test } from 'node:test';
import { board, say, show } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { placeAt } from '../support/probe.js';

const LONG = 'and that takes so many words that all is over by now.';

/** A plate with this in it, between two others, and what changes at the second sentence. */
function holding(things, then = {}) {
  let map;
  const film = build(() => {
    map = board({
      a: { at: [1, 1] },
      mid: { at: [2, 1] },
      z: { at: [3, 1], runs: ['one', 'two'] },
      ...things,
    });
    show(map);
    say`This is how it is at first, ${LONG}`;
    say`Now ${() => map.to(then)}something is said of it, ${LONG}`;
  });
  return { film, map };
}

const isIn = (one, other) =>
  one.x >= other.x - 1 &&
  one.y >= other.y - 1 &&
  one.x + one.w <= other.x + other.w + 1 &&
  one.y + one.h <= other.y + other.h + 1;

test('board: a drawing in a plate gets the room below its name, and keeps it while the plate changes', () => {
  const rooms = [];
  const draw = (pen, v) => {
    rooms.push([v.w, v.h]);
    pen.rect(0, 0, v.w, v.h * v.full, { fill: 'blue' });
  };
  const { film, map } = holding({ pic: { draw, full: 0.5, in: 'mid' } }, { pic: { full: 1 } });
  same(problemsOf(film), []);
  const plate = placeAt(film, map.at('mid'), 0.5);
  const pic = placeAt(film, map.at('pic'), 0.5);
  ok(isIn(pic, plate), 'it is in the plate');
  const name = inspect(film.frame(0.5)).find(({ text }) => text === 'mid');
  ok(pic.y >= name.y1, 'below the name');
  near(pic.x - plate.x, plate.x + plate.w - pic.x - pic.w, 1);
  rooms.length = 0;
  film.frame(film.duration);
  const { growth } = map.plan;
  near(rooms.at(-1)[0] * growth, pic.w, 1);
  near(rooms.at(-1)[1] * growth, pic.h, 1);
  const blue = inspect(film.frame(film.duration)).find(
    ({ x0, y0, y1 }) =>
      Math.abs(x0 - pic.x) < 1 && Math.abs(y0 - pic.y) < 1 && y1 - y0 > 0.9 * pic.h,
  );
  ok(blue, 'it fills the room that it was told');
});

for (const [name, value] of [
  ['cells', { cells: 8, in: 'mid' }],
  ['a bar', { bar: 0.4, name: 'full', in: 'mid' }],
  ['words', { words: 'has no job', in: 'mid' }],
  ['code', { code: 'read(x)\nwrite(y)', in: 'mid' }],
])
  test(`board: ${name} in a plate stand inside it, and cards beside them`, () => {
    const card = { card: 'job', in: 'mid' };
    const { film, map } = holding({ inner: value }, { job: card });
    same(problemsOf(film), []);
    const at = (key, t) => placeAt(film, [map.at(key).nodes ?? map.at(key)].flat()[0], t);
    for (const t of [0.5, film.duration - 0.1]) ok(isIn(at('inner', t), at('mid', t)));
    const [job, inner] = [at('job', film.duration - 0.1), at('inner', film.duration - 0.1)];
    ok(isIn(job, at('mid', film.duration - 0.1)));
    ok(job.y + job.h <= inner.y + 1, 'the card stands above it');
    near(at('inner', 0.5).y, inner.y, 0.5, 'and it does not move for the card');
  });

for (const [name, things, says] of [
  [
    'two at once',
    { p: { cells: 4, in: 'mid' }, q: { bar: 1, in: 'mid' } },
    /'p' and 'q' stand in 'mid' at once/,
  ],
  [
    'cells in a row',
    { r: { at: [4, 1], holds: ['top'] }, p: { cells: 4, in: 'top' } },
    /cannot stand in 'top'/,
  ],
  ['cells in no plate', { p: { cells: 4, in: 'nowhere' } }, /'nowhere'/],
])
  test(`board: ${name}: told`, () => {
    const told = problemsOf(holding(things).film);
    ok(
      told.some((text) => says.test(text)),
      told.join('\n'),
    );
  });

test('board: what is no card is not sent along the arrows', () => {
  let map;
  const film = build(() => {
    map = board({ a: { at: [1, 1] }, b: { at: [2, 1] }, 'a -> b': {}, p: { cells: 4, in: 'a' } });
    show(map);
    say`This is ${() => map.to({ p: { in: 'b' } }, { move: { p: 'b' } })}how it is, ${LONG}`;
  });
  ok(/'p' is sent along the arrows, and it is no card/.test(problemsOf(film)[0]));
});
