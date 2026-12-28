// A plate that is a tray: its cards lie side by side in the order in which they came, short and long ones.
import { test } from 'node:test';
import { board, say, show } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { momentsBetween, placeAt, sameBackwards } from '../support/probe.js';
import { expectText } from '../support/problems.js';

const VIDEO = { w: 190 };
const PHOTO = { card: '', w: 66 };
const things = {
  api: { at: [1, 1] },
  queue: { at: [2, 1], tray: true },
  worker: { at: [3, 1] },
  'api -> queue': {},
  'queue -> worker': {},
  a: { card: '41', in: 'queue', ...VIDEO },
  b: { ...PHOTO, in: 'queue' },
  c: { card: '43', in: 'queue', ...VIDEO },
};
function filmOf(change, given = things) {
  let map;
  const film = build(() => {
    map = board(given);
    show(map);
    say`one two three four ${() => change(map)}five six seven eight nine ten eleven twelve.`;
    say`And so it stands for a while.`;
  });
  return { film, map, end: film.duration - 0.1 };
}
const boxes = (film, map, t, names) => names.map((name) => placeAt(film, map.things.get(name), t));

test('board tray: cards lie side by side, the first at the right end, each as wide as it is told', () => {
  const { film, map } = filmOf(() => {});
  same(problemsOf(film), []);
  const [a, b, c] = boxes(film, map, 1, ['a', 'b', 'c']);
  const queue = placeAt(film, map.at('queue'), 1);
  ok(a.x > b.x + b.w && b.x > c.x + c.w, 'from the right to the left');
  near(b.w / a.w, 66 / 190, 0.01);
  for (const one of [a, b, c]) {
    near(one.y, a.y, 0.5);
    ok(one.x > queue.x + 8 && one.x + one.w < queue.x + queue.w - 8, 'in the tray');
  }
});

test('board tray: when the first one goes the others move up as it sets out, and one that comes stands at the end', () => {
  const { film, map, end } = filmOf((m) =>
    m.to(
      { a: { in: 'worker' } },
      { d: { card: '44', in: 'queue', ...VIDEO } },
      { move: { d: 'api' } },
    ),
  );
  same(problemsOf(film), []);
  const before = boxes(film, map, 1, ['a', 'b', 'c']);
  const [b, c, d] = boxes(film, map, end, ['b', 'c', 'd']);
  near(b.x + b.w, before[0].x + before[0].w, 0.5);
  near(b.x - (c.x + c.w), before[1].x - (before[2].x + before[2].w), 0.5);
  ok(d.x + d.w < c.x, 'the new one is the last');
  const trip = map.things.get('a').tracks.trip.keys.at(-1);
  near(map.things.get('b').tracks.box.keys[0].t, trip.t, 0.05);
  for (const t of momentsBetween(1, end, 1 / 15)) {
    const all = boxes(film, map, t, ['b', 'c', 'd']).filter(({ w }) => w);
    for (const [i, one] of all.slice(1).entries())
      ok(one.x + one.w < all[i].x + 1, `they keep their order at ${t}`);
  }
  sameBackwards(film);
});

test('board tray: a card that comes back stands at the end, and nothing moves for one that comes', () => {
  const { film, map, end } = filmOf((m) => m.to({ a: { in: 'worker' } }, { a: { in: 'queue' } }));
  same(problemsOf(film), []);
  const [a, b, c] = boxes(film, map, end, ['a', 'b', 'c']);
  ok(a.x + a.w < c.x && c.x + c.w < b.x, 'b, c, a');
  same(map.things.get('b').tracks.box.keys.length, 1);
});

test("board tray: 'left' has its first card at the left end", () => {
  const { film, map } = filmOf(() => {}, { ...things, queue: { at: [2, 1], tray: 'left' } });
  const [a, b, c] = boxes(film, map, 1, ['a', 'b', 'c']);
  ok(a.x + a.w < b.x && b.x + b.w < c.x, 'from the left to the right');
});

test('board tray: rows in a tray are told, and another word for its end', () => {
  const { film } = filmOf(() => {}, {
    ...things,
    queue: { at: [2, 1], tray: true, runs: ['a line'] },
  });
  expectText(problemsOf(film)[0], /'queue' is a tray.*and has lines or rows/);
  const other = filmOf(() => {}, { ...things, queue: { at: [2, 1], tray: 'top' } });
  expectText(problemsOf(other.film)[0], /the tray 'queue'.*'top'/);
});

test('board card: one that is crossed out has a line across it, and keeps its colour', () => {
  const { film, map, end } = filmOf((m) => m.to({ a: { crossed: true } }));
  same(problemsOf(film), []);
  const box = placeAt(film, map.things.get('a'), end);
  const lines = (t) =>
    inspect(film.frame(t)).filter(
      ({ kind, x0, x1, y0, y1 }) =>
        ['line', 'poly', 'path'].includes(kind) &&
        x0 > box.x - 20 &&
        x1 < box.x + box.w + 20 &&
        y1 - y0 > 30 &&
        y0 > box.y - 20 &&
        y1 < box.y + box.h + 20,
    );
  same([lines(1).length, lines(end).length], [0, 1]);
});

test('board plate: a card in a plate that is a little low for it stays clear of its edge', () => {
  const { film, map } = filmOf(() => {}, {
    phone: { x: 960, y: 500, w: 500, h: 232 },
    a: { card: 'one', in: 'phone' },
  });
  same(problemsOf(film), []);
  const [phone, a] = boxes(film, map, 1, ['phone', 'a']);
  const name = inspect(film.frame(1)).find(({ text }) => text === 'phone');
  const left = phone.y + phone.h - (a.y + a.h);
  ok(left > 10 && a.y >= name.y1 - 14, `${left} px below it, ${a.y - name.y1} above`);
});

test('board plate: cards in a plate that is too low for them begin under its name', () => {
  const { film, map } = filmOf(() => {}, {
    store: { x: 960, y: 500, w: 500, h: 170 },
    a: { card: 'one', in: 'store' },
    b: { card: 'two', in: 'store' },
  });
  const store = placeAt(film, map.at('store'), 1);
  const name = inspect(film.frame(1)).find(({ text }) => text === 'store');
  const [a] = boxes(film, map, 1, ['a']);
  ok(
    a.y >= name.y1 - 14,
    `the first card at ${a.y}, the name ends at ${name.y1}, the plate begins at ${store.y}`,
  );
});

test('board plate: one that is too low for its cards is told, with the height that they need', () => {
  const filled = (store, more = {}) => {
    const { film, map } = filmOf(() => {}, {
      store: { x: 960, y: 500, w: 500, ...store },
      a: { card: 'one', in: 'store' },
      b: { card: 'two', in: 'store', ...more },
    });
    const [plate, last] = boxes(film, map, 1, ['store', 'b']);
    const problems = problemsOf(film);
    return { problems, fix: film.problems[0]?.fix, free: plate.y + plate.h - (last.y + last.h) };
  };
  for (const more of [{}, { sub: 'too large' }]) {
    const { problems, fix, free } = filled({ h: 170 }, more);
    same(problems.length, 1);
    ok(free < 0, 'it hangs out');
    expectText(problems[0], /^'store' on .* has h: 170, and its cards hang out of it/);
    const [, repair] = fix.match(/h: (\d+)/);
    for (const mended of [{ h: Number(repair) }, {}]) {
      const good = filled(mended, more);
      same(good.problems, []);
      ok(good.free > 7, `with ${JSON.stringify(mended)} ${good.free} px are left`);
    }
  }
});

test('board plate: one with a stroke in its name, and rows that are too many for its height, is told too', () => {
  const { film } = filmOf(() => {}, {
    'store/new': { x: 960, y: 500, w: 500, h: 200, holds: ['read', 'written'] },
    a: { card: 'one', in: 'store/new/written' },
  });
  expectText(problemsOf(film)[0], /^'store\/new' on .* has h: 200, and its cards hang out of it/);
});
