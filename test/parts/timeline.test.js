// timeline: rows on one axis, a line that crosses them at one moment, and what came of each row at its end.
import { test } from 'node:test';
import { focus, say, show, timeline } from 'onword';
import { returns } from '../../src/check/returns.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import {
  bottom,
  clearWordsAt,
  drawnFor,
  middleY,
  momentsBetween,
  placeAt,
  right,
  ringAt,
  sameBackwards,
  textsAt,
} from '../support/probe.js';
import { expectText } from '../support/problems.js';

const kitchen = {
  roast: [0, 60, { ahead: true }],
  buns: [0, 60, { pieces: 6 }],
};
const axis = { to: 80, unit: 'min', ticks: [0, 30, 60], now: 0 };

/** One timeline, and what each sentence does to it. */
const filmOf = ([things, options], ...changes) => {
  let made;
  const film = build(() => {
    made = timeline(things, options);
    show(made);
    for (const change of changes)
      say`Now ${() => change(made)}it goes on for so many words that all of it is over by now.`;
  });
  return { film, time: made };
};
/** What is told of it, each with its repair. */
const toldOf = (given, ...changes) => {
  const { film } = filmOf(given, ...changes);
  return film.problems.map(({ what, fix }) => `${what}: ${fix}`).join('\n');
};

/** When the n-th sentence has been said, and all of it is over. */
const endOf = (film, n) => film.lines[n].words.at(-1).end;
/** The colours of the shapes of one bar, from left to right. */
const coloursOf = (film, bar, t) =>
  drawnFor(film, bar, t)
    .filter(({ kind, fill }) => kind === 'rect' && fill)
    .map(({ fill }) => fill);
const cut = (how) => ({ line: 45, name: 'no power', ...how });

test('timeline: the time runs for every row, and what the line says comes when it is there', () => {
  const { film, time } = filmOf([kitchen, axis], (x) => x.to({ now: 45, cut: cut() }));
  same(problemsOf(film), []);
  const start = film.lines[0].words[0].end;
  same(time.at('roast').tracks.now.keys.length, 1);
  const [run] = time.at('roast').tracks.now.keys;
  ok(run.t >= start - 0.2);
  for (const t of momentsBetween(0, run.t + run.d - 0.02, 0.05))
    ok(!textsAt(film, t).some(({ text, alpha }) => text === 'no power' && alpha > 0.02), `at ${t}`);
  const words = clearWordsAt(film, endOf(film, 0));
  ok(words.includes('no power') && words.includes('45'), 'the axis tells the moment of the line');
  sameBackwards(film);
});

test('timeline: a line through chosen rows leaves out the others', () => {
  const four = { a: [0, 9], b: [0, 9], c: [0, 9], d: [0, 9] };
  const { film, time } = filmOf([{ ...four, x: { line: 4, rows: ['a', 'b', 'd'] } }, { to: 9 }]);
  same(time.at('x').read().through, [0, 1, 3, 3]);
  const place = placeAt(film, time.at('x'), 0.1);
  ok(place.y < placeAt(film, time.at(['a', 1]), 0.1).y);
  ok(bottom(place) > bottom(placeAt(film, time.at(['d', 1]), 0.1)));
});

test('timeline: what was under way is lost, and only that: the pieces before it stay', () => {
  const { film, time } = filmOf(
    [kitchen, axis],
    (x) => x.to({ now: 45, cut: cut() }),
    (x) => x.to({ cut: { again: 'again' } }),
    (x) => x.to({ now: 80 }),
  );
  const at = (n) =>
    film.at(endOf(film, n), () => {
      film.frame(endOf(film, n));
      const { bars } = time.at('buns').s;
      return [...bars.values()].map(({ from, to, lost }) => [from, to, lost.length]);
    });
  same(
    at(0).map(([, , n]) => n),
    [0, 0, 0, 0, 0, 0],
    'the line alone takes nothing',
  );
  same(at(2), [
    [0, 10, 0],
    [10, 20, 0],
    [20, 30, 0],
    [30, 40, 0],
    [45, 55, 1],
    [55, 65, 0],
  ]);
  ok(clearWordsAt(film, endOf(film, 2)).includes('again'));
  ok(coloursOf(film, time.at(['roast', 1]), endOf(film, 2)).includes('red'));
  ok(!coloursOf(film, time.at(['roast', 1]), endOf(film, 0)).includes('red'));
});

test('timeline: a row keeps its height on the screen, and a new one takes the first free place', () => {
  const { film, time } = filmOf(
    [{ a: [0, 4], b: [1, 5], c: [2, 6] }, { to: 8 }],
    (x) => x.to({ a: null }),
    (x) => x.to({ d: [3, 7], e: [4, 8] }),
  );
  const middleAt = (name, t) => middleY(placeAt(film, time.at([name, 1]), t));
  const before = ['b', 'c'].map((name) => middleAt(name, 0.1));
  same(
    ['b', 'c'].map((name) => middleAt(name, endOf(film, 1))),
    before,
  );
  ok(middleAt('d', endOf(film, 1)) < before[0], 'where the first one was');
  ok(middleAt('e', endOf(film, 1)) > before[1]);
});

test('timeline: a line stays when a row that it crossed goes', () => {
  const { film, time } = filmOf(
    [{ a: [0, 4], b: [1, 5], x: { line: 3, rows: ['a', 'b'] } }, { to: 8 }],
    (x) => x.to({ a: null }),
  );
  same(film.problems, []);
  same(time.at('x').tracks.through.target(), [1, 1]);
});

test('timeline: four rows have letters of 52 px and more, and names stand over steps that need the room', () => {
  const four = filmOf([
    {
      a: [0, 9],
      b: [0, 9],
      c: [0, 9],
      'd, with a longer name': [0, 9, 'words'],
      x: { line: 3 },
      q: { words: 'Which?' },
    },
    { to: 9 },
  ]);
  const sizes = textsAt(four.film, 0.5).map(({ size }) => size);
  ok(sizes.length > 8 && Math.min(...sizes) >= 52, `the smallest is ${Math.min(...sizes)}`);
  const steps = { bars: ['carry the plates', 'wash', 'dry and put away'], name: 'after dinner' };
  const { film, time } = filmOf([{ a: steps }]);
  const name = textsAt(film, 0.1).find(({ text }) => text === 'after dinner');
  const first = placeAt(film, time.at(['a', 'wash']), 0.1);
  ok(name.y1 <= first.y, 'the name is over its row');
  ok(
    !textsAt(film, 0.1).some(({ text }) => text === '0'),
    'steps alone have no numbers under them',
  );
  for (const { x0, x1 } of textsAt(film, 0.1)) ok(x0 >= 0 && x1 <= 1920);
});

test('timeline: words in a bar stand where no line crosses them, from the start', () => {
  const { film, time } = filmOf([{ a: [0, 10, 'a permit'], x: { line: 3 } }, { to: 12 }]);
  const words = textsAt(film, 0.1).find(({ text }) => text === 'a permit');
  const line = placeAt(film, time.at('x'), 0.1);
  ok(words.x0 > right(line) || words.x1 < line.x);
});

test('timeline: where a bar begins again its own words make way for the word that says so', () => {
  const { film } = filmOf([{ a: [0, 8, 'on stage'], x: { line: 1 } }, { to: 16 }], (x) =>
    x.to({ x: { again: 'once more' } }),
  );
  same(problemsOf(film), []);
  ok(clearWordsAt(film, 0.1).includes('on stage'));
  const words = clearWordsAt(film, endOf(film, 0));
  ok(words.includes('once more') && !words.includes('on stage'), words.join());
});

test('timeline: .jump() is the first scene again, or the last one, and .reset() the first', () => {
  const { film, time } = filmOf(
    [kitchen, axis],
    (x) => x.to({ now: 45, cut: cut({ again: true }) }),
    (x) => x.jump({ buns: { name: 'rolls' } }, { from: 'here' }),
    (x) => x.jump({ roast: { name: 'pie' } }),
    (x) => x.reset(),
  );
  same(problemsOf(film), []);
  const has = (n) => clearWordsAt(film, endOf(film, n));
  ok(has(1).includes('rolls') && has(1).includes('no power'));
  ok(has(2).includes('pie') && has(2).includes('buns') && !has(2).includes('no power'));
  ok(has(3).includes('roast') && !has(3).includes('pie'));
  same(
    film.at(endOf(film, 3), () => time.at('roast').read().now),
    0,
  );
  sameBackwards(film);
});

test('timeline: a focus on one row leaves the others pale while it changes, and the axis as it is', () => {
  let time;
  const film = build(() => {
    time = timeline({ a: [0, 9, { ahead: true }], b: [0, 9, { ahead: true }] }, { to: 9, now: 2 });
    show(time);
    say`${() => focus(time.at('a'), { hold: true })}One of them ${() => time.to({ a: { now: 9 } })}goes on for so many words that it is still under way.`;
  });
  const [run] = time.at('a').tracks.now.keys;
  film.frame(run.t + run.d / 2);
  const [first, second, below] = [time.at('a'), time.at('b'), time.kids.find((kid) => kid.isAxis)];
  same(first.s.quiet, 0);
  same(below.s.quiet, 0);
  near(second.s.quiet, 1);
});

test('timeline: a ring round a row goes round its bar and its name, and leaves free what a line says between two rows', () => {
  for (const [name, over] of [
    ['b', 'c'],
    ['c', 'c'],
  ]) {
    const two = { bars: [0, 9], name: 'two lines\nof a name' };
    const rows = { a: two, b: two, c: two };
    const line = { line: 4, name: 'gone', state: 'no', rows: [over] };
    const { film, time } = filmOf([{ ...rows, x: line }, { to: 9 }], (x) => x.mark(name));
    const t = endOf(film, 0) - 0.3;
    const ring = ringAt(film, t);
    const [top, low] = [ring.y0, ring.y1];
    const words = textsAt(film, t).find(({ text }) => text === 'gone');
    const own = placeAt(film, time.at([name, 1]), t);
    ok(top < own.y - 4 && low > bottom(own) + 4, `the ring of ${name} crosses its bar`);
    const free = Math.max(top - words.y1, words.y0 - low);
    ok(free > 0, `the ring of ${name} is ${-free} px in the words`);
  }
});

test('timeline: the title over the ends goes with a jump and comes back with the next end, which is no fault', () => {
  const end = { a: { end: { lost: 'all' } } };
  const { film } = filmOf(
    [{ a: [0, 9] }, { to: 9 }],
    ...[(x) => x.to(end), (x) => x.jump({}), (x) => x.to(end)],
  );
  same(returns(film), []);
});

test('timeline: a bar and an end take other words with .to(), and what is said of one row leaves the others pale', () => {
  let time;
  const film = build(() => {
    const rows = { a: { bars: [0, 5, 'hay'], end: { kept: 'all' } }, b: [0, 9, 'hay'] };
    time = timeline(rows, { to: 9 });
    show(time);
    say`One ${() => time.at(['a', 'hay']).to('straw')}two ${() => time.at(['a', 'all']).to('none')}three four five.`;
    say`${() => focus(time.at('a'), { hold: true })}There was hay in it before.`;
  });
  same(problemsOf(film), []);
  const words = clearWordsAt(film, endOf(film, 0));
  same(
    ['hay', 'straw', 'all', 'none'].map((word) => words.includes(word)),
    [true, true, false, true],
  );
  film.frame(film.duration - 0.1);
  near(time.at('b').kids[0].s.quiet, 1);
});

test('timeline: ends stand behind their row, an empty one is a place, and new words take over', () => {
  const { film, time } = filmOf(
    [{ a: { bars: [0, 4], end: { lost: '' } }, b: [0, 4] }, { to: 5 }],
    (x) => x.to({ a: { end: { lost: ['two plates', 'bad'] } }, b: { end: { kept: 'all' } } }),
  );
  same(clearWordsAt(film, 0.1).includes('lost'), true);
  const words = textsAt(film, endOf(film, 0));
  const [lost, kept] = ['two plates', 'all'].map((name) => words.find(({ text }) => text === name));
  ok(lost.x0 > right(placeAt(film, time.at(['a', 1]), endOf(film, 0))));
  ok(kept.x0 > lost.x1, 'the second title is a column of its own');
  same(words.find(({ text }) => text === 'two plates').fill, 'red.ink');
});

test('timeline: what cannot be drawn is told with its repair', () => {
  const rows = { eggs: [0, 8] };
  expectText(
    toldOf([rows], (x) => x.to({ now: 4 })),
    /no time that runs[\s\S]*now: 0/,
  );
  expectText(
    toldOf([rows], (x) => x.to({ egs: { now: 4 } })),
    /no 'egs'[\s\S]*it has 'eggs'/,
  );
  expectText(toldOf([{ ...rows, x: { line: 4, rows: ['ham'] } }]), /crosses 'ham'/);
  expectText(
    toldOf([
      {
        eggs: [
          [0, 8],
          [6, 9],
        ],
      },
    ]),
    /lie on each other[\s\S]*two rows/,
  );
  expectText(toldOf([{ eggs: [8, 2] }]), /earlier moment first/);
  expectText(toldOf([{ eggs: 'boil' }]), /for a bar[\s\S]*for a line/);
  expectText(toldOf([{ x: { line: 6, until: 2 } }]), /a later one for until/);
  expectText(toldOf([{ ...rows, x: { line: 4, row: ['eggs'] } }]), /row/);
  expectText(
    toldOf([{ a: [0, 4, 'one'], b: [0, 4, 'one'] }], (x) => x.mark('one')),
    /2 times[\s\S]*\['a', 'one'\]/,
  );
});
