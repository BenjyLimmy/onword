// board: what something leaves or passes, and what lies on that, meanwhile.
import { test } from 'node:test';
import { board, say, show } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { momentsBetween, placeAt } from '../support/probe.js';

const LONG = 'and it goes on for so many words that all of it is over by now.';

/** A board of two plates, of which something goes from the one to the other. */
function sending(things, trip, move) {
  let map;
  const film = build(() => {
    map = board({
      server: { at: [1, 1], runs: ['decide', 'sign'] },
      store: { at: [2, 1], runs: ['keep it all'] },
      'server -> store': {},
      ...things,
    });
    show(map);
    say`Now ${() => map.to(trip, { move })}it goes, ${LONG}`;
  });
  const { t, d } = film.events.find(({ kind }) => kind === 'journey');
  return { film, map, from: t, until: t + d };
}

/** What is drawn of a thing at t: the places of its shapes and words in the order of all that is drawn. */
function orderAt(film, t, thing) {
  const all = inspect(film.frame(t));
  const own = placeAt(film, thing, t);
  const isIts = ({ x0, y0, x1, y1 }) =>
    x0 > own.x - 12 && y0 > own.y - 12 && x1 < own.x + own.w + 12 && y1 < own.y + own.h + 12;
  const face = all.findLastIndex(
    ({ kind, x0, x1, alpha }) =>
      kind === 'rect' &&
      alpha > 0.9 &&
      x1 - x0 > own.w - 2 &&
      x0 < own.x + 2 &&
      x1 > own.x + own.w - 2,
  );
  return { all, face, isIts };
}

test('board: what lies on a plate, or stands in it, is seen while something leaves it', () => {
  const things = {
    key: { card: 'key', x: 500, y: 700 },
    note: { words: 'a note', x: 700, y: 740, size: 's' },
    held: { card: 'held', in: 'server' },
  };
  const { film, map, from, until } = sending(
    things,
    { slip: { card: 'slip', in: 'store' } },
    {
      slip: 'server',
    },
  );
  const moments = momentsBetween(from + 0.02, until - 0.02, 0.1);
  ok(moments.length > 5);
  for (const t of moments) {
    const { all, face } = orderAt(film, t, map.at('server'));
    for (const word of ['key', 'a note', 'held'])
      ok(
        all.findIndex(({ text }) => text === word) > face,
        `${word} is under the plate at ${t.toFixed(2)} s`,
      );
  }
  const { all, face } = orderAt(film, from + 0.1, map.at('server'));
  ok(all.findIndex(({ text }) => text === 'slip') < face, 'what leaves comes out from under it');
});

test('board: words that pass between two plates which stand close are never cut', () => {
  const near = {
    server: { x: 500, y: 500, w: 800, h: 300 },
    store: { x: 1390, y: 500, w: 900, h: 300 },
  };
  const far = {
    server: { x: 300, y: 500, w: 400, h: 300 },
    store: { x: 1500, y: 500, w: 400, h: 300 },
  };
  for (const [places, isOver] of [
    [near, true],
    [far, false],
  ]) {
    const { film, map, from, until } = sending(places, {}, { 'a few words': ['server', 'store'] });
    const half = (from + until) / 2;
    const { all, face } = orderAt(film, isOver ? half : from + 0.1, map.at('server'));
    const word = all.findIndex(({ text }) => text === 'a few words');
    ok(word >= 0);
    same(word > face, isOver);
  }
});

test('board: words that pass beside the edge of the picture are not cut by it', () => {
  const film = build(() => {
    const map = board({ a: { at: [1, 1] }, b: { at: [2, 1] }, 'a -> b': {} }, { letters: 1.7 });
    show(map);
    say`Now ${() => map.to({}, { move: { 'is the file there already?': ['b', 'a'] } })}words pass between the two, and that takes a while.`;
  });
  const { t, d } = film.events.find(({ kind }) => kind === 'journey');
  let seen = 0;
  for (const u of [0.05, 0.2, 0.5, 0.8, 0.95])
    for (const { text, x0, x1 } of inspect(film.frame(t + u * d)))
      if (text === 'is the file there already?') {
        seen++;
        ok(x0 >= 0 && x1 <= 1920, `at ${u} of the way they stand from ${x0} to ${x1}`);
      }
  ok(seen > 2, `seen ${seen} times`);
});
