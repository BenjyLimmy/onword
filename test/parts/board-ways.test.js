// board: ways that share a road or a side, and small words that come and go.
import { test } from 'node:test';
import { board, say, show } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { cueAt, momentsBetween, placeAt, textsAt } from '../support/probe.js';

const LONG = 'and it goes on for so many words that all of it is over by now.';

test('board: of two ways on one road the one with a colour lies above, in whatever order they are written', () => {
  const lines = (ways, patch) => {
    let map;
    const film = build(() => {
      map = board({ a: { at: [1, 1] }, b: { at: [3, 1] }, c: { at: [2, 2] }, ...ways });
      show(map);
      say`Now ${() => patch && map.to(patch)}it is so, ${LONG}`;
    });
    same(problemsOf(film), []);
    return film.at(film.duration - 0.1, () =>
      map.kids.filter(({ kind }) => kind === 'way').map(({ key }) => key),
    );
  };
  const [good, plain] = [{ 'a -> b': { as: 'good' } }, { 'a -> c': {} }];
  same(lines({ ...good, ...plain }), ['a -> c', 'a -> b']);
  same(lines({ ...plain, ...good }), ['a -> c', 'a -> b']);
  same(lines({ 'a -> b': {}, 'a -> c': {} }), ['a -> b', 'a -> c'], 'else the later one');
  same(lines({ 'a -> b': {}, 'a -> c': {} }, { 'a -> b': { state: 'no' } }), ['a -> c', 'a -> b']);
  same(lines({ 'a -> b': {}, 'a -> c': { state: 'ghost' } }), ['a -> c', 'a -> b']);
});

test('board: a way that ends where another one begins keeps its head apart from that one', () => {
  let map;
  build(() => {
    map = board({
      phone: { at: [1, 2] },
      arrivals: { at: [2, 2] },
      worker: { at: [3, 3], runs: ['check', 'copy'] },
      shown: { at: [4, 2] },
      family: { at: [5, 2] },
      'your server': { at: [[2, 3], 1] },
      database: { at: [[4, 5], 1] },
      row: { card: 'waits', in: 'database' },
      'your server -> database': {},
      'worker -> your server': {},
    });
    show(map);
    say`This is how it is.`;
  });
  const { ways } = map.plan.scenes[0];
  const [x, y] = ways.get('worker -> your server').points.at(-1);
  const [x0, y0] = ways.get('your server -> database').points[0];
  const apart = Math.abs(x - x0) + Math.abs(y - y0);
  ok(apart >= 44, `they are ${apart.toFixed(0)} px apart`);
});

test('board: small words that go stay in their plate until they are gone', () => {
  let map;
  const film = build(() => {
    map = board({ store: { at: [1, 1], sub: 'it is full' }, other: { at: [2, 1] } });
    show(map);
    say`It is so and now ${() => map.to({ store: { sub: null } })}it goes, ${LONG}`;
  });
  const t = cueAt(film, 0, 'now');
  const small = (at) => textsAt(film, at).find(({ text }) => text === 'it is full');
  const before = small(t - 0.05);
  let seen = 0;
  for (const at of momentsBetween(t, t + 0.6)) {
    const now = small(at);
    if (!now || now.alpha < 0.05) continue;
    seen++;
    const plate = placeAt(film, map.at('store'), at);
    ok(now.y1 < plate.y + plate.h + 1, `it is over the edge at ${at.toFixed(2)} s`);
    ok(Math.abs(now.y0 - before.y0) < 30, `it has jumped at ${at.toFixed(2)} s`);
  }
  ok(seen > 3, `it was looked at in ${seen} pictures`);
});

test('board: a place that is kept free has its room, ways go round it, and nothing is seen there', () => {
  const things = { a: { at: [1, 1] }, c: { at: [3, 1] }, 'a -> c': {} };
  const made = (more) => {
    let map;
    const film = build(() => {
      map = board({ ...things, ...more });
      show(map);
      say`This is how it is.`;
    });
    same(problemsOf(film), []);
    return { film, map };
  };
  const { film, map } = made({ later: { empty: true, at: [2, 1], w: 400, h: 300 } });
  const place = placeAt(film, map.at('later'), 1);
  ok(place.w >= 400 && place.h >= 300, `it is ${place.w} by ${place.h}`);
  const isOver = ({ x0, x1, y0, y1 }) =>
    x1 > place.x + 20 &&
    x0 < place.x + place.w - 20 &&
    y1 > place.y + 20 &&
    y0 < place.y + place.h - 20;
  const isPart = ({ kind, x0, x1 }) => kind !== 'path' && x1 - x0 < 1900;
  same(
    inspect(film.frame(1)).filter((one) => isPart(one) && isOver(one)),
    [],
  );
  const { points } = map.plan.scenes[0].ways.get('a -> c');
  ok(points.length > 2, 'the way goes round it');
  same(made({}).map.plan.scenes[0].ways.get('a -> c').points.length, 2);
});
