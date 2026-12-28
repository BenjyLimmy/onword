// What a board lets an author say of words, of one line of code, and of an arrow that does not arrive.
import { test } from 'node:test';
import { board, say, show } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { placeAt, ringAt } from '../support/probe.js';
import { expectText } from '../support/problems.js';

const filmOf = (things, change = () => {}) => {
  let map;
  const film = build(() => {
    map = board(things);
    show(map);
    say`one two three four ${() => change(map)}five six seven eight nine ten.`;
    say`And so it stands for a while.`;
  });
  return { film, map, end: film.duration - 0.1 };
};
const sizeOf = (how) => {
  const { film, map, end } = filmOf({ a: { at: [1, 1] }, q: { words: 'Who?', ...how } });
  const word = inspect(film.frame(end)).find(({ text }) => text === 'Who?');
  return { px: word.size, growth: map.plan.growth, box: placeAt(film, map.things.get('q'), end) };
};

test('board words: their size is the one that is asked for, at the foot and at a place in px', () => {
  for (const place of [{}, { x: 960, y: 200 }]) {
    for (const [size, px] of [
      ['s', 40],
      [undefined, 52],
      ['l', 72],
      ['xl', 104],
      [112, 112],
    ]) {
      const said = sizeOf({ size, ...place });
      near(said.px, px * said.growth, 0.5, `${size} at ${JSON.stringify(place)}`);
      ok(said.box.h > said.px, 'they have the room for it');
    }
  }
});

test('board words: a size that is none is told', () => {
  const { film } = filmOf({ q: { words: 'Who?', size: 'huge' } });
  expectText(problemsOf(film)[0], /the size of 'q' is 'huge'/);
});

test('board code: one line of it can be marked, by its number or by its words', () => {
  const things = { update: { code: 'UPDATE photos\n  SET tries = tries + 1\nWHERE id = 47;' } };
  for (const key of [2, 'tries = tries + 1']) {
    const { film, map, end } = filmOf(things, (m) => m.mark(['update', key]));
    same(problemsOf(film), []);
    const line = placeAt(film, map.at(['update', key]), end);
    const code = placeAt(film, map.things.get('update'), end);
    ok(line.h < code.h / 2 && line.y > code.y, 'one line of three');
    const ring = ringAt(film, film.cues[0].t + 1);
    ok(ring && ring.y1 - ring.y0 < code.h / 1.8, 'and the ring is round that line');
  }
  const { film } = filmOf(things, (m) => m.mark(['update', 7]));
  expectText(problemsOf(film)[0], /7/);
});

test('board way: a ghost can end before its target', () => {
  const things = { a: { at: [1, 1] }, b: { at: [2, 1] } };
  const tipOf = (how) => {
    const { film, map, end } = filmOf({ ...things, 'a -> b': { state: 'ghost', ...how } });
    same(problemsOf(film), []);
    const way = placeAt(film, map.things.get('a -> b'), end);
    return [way.x + way.w, placeAt(film, map.at('b'), end).x, way.x];
  };
  const [tip, target, start] = tipOf({});
  const [shortTip, , shortStart] = tipOf({ short: 60 });
  near(tip - shortTip, 60, 1);
  near(shortStart, start, 0.5);
  ok(target - shortTip >= 60, `it ends ${target - shortTip} px before it`);
});

test('board: a thing that is given again as it is changes nothing, and takes no time', () => {
  const each = {
    a: { at: [1, 1], runs: ['read it'] },
    b: { at: [2, 1], sub: 'here' },
    c: { at: [3, 1], tray: true },
    'a -> b': {},
    'b -> c': { state: 'ghost', short: 60 },
    job: { card: '47', in: 'b' },
    long: { card: 'long', w: 190, in: 'c' },
    q: { words: 'Who?' },
    large: { words: 'Why?', size: 112 },
    share: { bar: 0.5, name: 'full' },
  };
  for (const [name, thing] of Object.entries(each)) {
    const { film, map } = filmOf(each, (m) => m.to({ [name]: thing }));
    same(problemsOf(film), []);
    const [{ t }] = film.cues;
    const after = film.events.filter((event) => event.kind === 'change' && event.t >= t - 0.5);
    same(
      after.map(({ node }) => node.title),
      [],
      `${name} of ${map.title}`,
    );
  }
});
