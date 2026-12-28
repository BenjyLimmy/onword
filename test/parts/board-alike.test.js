// board: several boards of one film with the same letters and the same columns.
import { test } from 'node:test';
import { board, say, show } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { placeAt, textsAt } from '../support/probe.js';

const LONG = 'and it goes on for so many words that all of it is over by now.';
const small = { a: { at: [1, 1] }, b: { at: [2, 1] }, 'a -> b': {} };
const large = {
  ...small,
  b: { at: [2, 1], holds: ['orders of today', 'orders of yesterday'] },
  c: { at: [3, 1], runs: ['read(order)', 'write(order, receipt)'] },
};

/** Two boards, one after the other; gives the film and both. */
function both(first, second, options) {
  let maps;
  const film = build(() => {
    maps = [board(first, typeof options === 'function' ? undefined : options)];
    maps.push(board(second, typeof options === 'function' ? options(maps[0]) : options));
    show(maps[0]);
    say`This is the first, ${LONG}`;
    say`Now ${() => show(maps[1])}comes the second, ${LONG}`;
  });
  return { film, maps, times: [0.5, film.duration - 0.2] };
}

const sizeOf = (film, t, word) => textsAt(film, t).find(({ text }) => text === word).size;

test('board: one that is like another has its columns, rows and letters', () => {
  for (const [first, second] of [
    [small, large],
    [large, small],
  ]) {
    const { film, maps, times } = both(first, second, (map) => ({ like: map }));
    same(problemsOf(film), []);
    const [here, there] = maps.map((map, i) => placeAt(film, map.at('a'), times[i]));
    same([here.x, here.y, here.w], [there.x, there.y, there.w]);
    same(sizeOf(film, times[0], 'a'), sizeOf(film, times[1], 'a'));
  }
  const alone = both(small, large);
  ok(sizeOf(alone.film, alone.times[0], 'a') > sizeOf(alone.film, alone.times[1], 'a') + 5);
});

test('board: a third that is like the second is like the first too', () => {
  let maps;
  const film = build(() => {
    const first = board(small);
    const second = board(small, { like: first });
    maps = [first, second, board(large, { like: second })];
    show(first);
    say`This is the first, ${LONG}`;
    say`Now ${() => show(maps[2])}comes the third, ${LONG}`;
  });
  same(
    maps.map(({ plan }) => plan.growth),
    Array(3).fill(maps[0].plan.growth),
  );
  near(placeAt(film, maps[0].at('b'), 0.5).x, placeAt(film, maps[2].at('b'), film.duration).x);
});

test('board: letters of a size that the author gives, also where things have px of their own', () => {
  const own = { a: { x: 500, y: 500, w: 400, h: 300 } };
  const { film, times } = both(small, own, { letters: 1.2 });
  same(problemsOf(film), []);
  for (const t of times) near(sizeOf(film, t, 'a'), 48 * 1.2, 0.1);
});

for (const [name, options, says] of [
  [
    'letters that have no room',
    { letters: 1.6 },
    /has letters: 1\.6, and there is room for 1\.\d+/,
  ],
  ['letters that nobody can read', { letters: 0.3 }, /cannot have letters: 0\.3/],
  ['what is no board', { like: 'map' }, /cannot be like/],
])
  test(`board: ${name}: told`, () => {
    const told = problemsOf(both(large, large, options).film);
    ok(
      told.some((text) => says.test(text)),
      told.join('\n'),
    );
  });
