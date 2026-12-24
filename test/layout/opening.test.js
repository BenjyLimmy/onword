// What a picture opens with is its subject: it stands large in the middle until the others come, and
// makes room for all of them in one move.
import { test } from 'node:test';
import { add, box, code, col, list, row, say, show, text } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { expectNoJump, expectUnmoved } from '../support/movement.js';
import { middleX, middleY, momentsBetween, placeAt, right } from '../support/probe.js';
import { words } from '../support/words.js';

const [MIDDLE_X, MIDDLE_Y] = [960, 540];

const roomsMade = (film) =>
  film.pictures.flatMap((picture) => picture.glides.filter(({ why }) => why === 'middle'));

const scalesOf = (film) => film.scales.map(({ k }) => k);

/** A browser, and one more thing with each sentence. */
function browserWithOthers(put, count = 2) {
  let browser;
  const others = ['server', 'database', 'cache', 'backup'].slice(0, count);
  const things = [];
  const film = build(() => {
    browser = box('browser', { icon: 'globe' });
    const place = put(browser);
    say`${words(10)}.`;
    for (const name of others) {
      const thing = box(name, { icon: 'server' });
      things.push(thing);
      say`One two three ${() => place(thing)}four five six.`;
    }
  });
  return { film, browser, things };
}

const FORMS = {
  'show(browser), add(server)': (browser) => {
    show(browser);
    return add;
  },
  'a row that is shown with one thing in it': (browser) => {
    const all = row(browser);
    show(all);
    return (thing) => all.add(thing);
  },
  'a row in a column': (browser) => {
    const all = row(browser);
    show(col(all));
    return (thing) => all.add(thing);
  },
};

for (const [name, put] of Object.entries(FORMS)) {
  test(`opening: one thing stands large in the middle, and makes room before the word that brings the next: ${name}`, () => {
    const { film, browser, things } = browserWithOthers(put);
    const [server] = things;
    const [room] = roomsMade(film);
    const begin = placeAt(film, browser, 1);
    near(middleX(begin), MIDDLE_X, 1, 'the middle across');
    near(middleY(begin), MIDDLE_Y, 1, 'the middle down');
    expectUnmoved(film, browser, 0.2, room.t);

    const end = placeAt(film, browser, film.duration);
    ok(begin.w > end.w * 1.25, 'it is not larger than later');

    const comes = film.cues[0].from;
    ok(
      room.t + film.paceAt(room.t) <= comes + 0.01,
      `it makes room at ${room.t}, not before ${comes}`,
    );
    ok(
      room.t >= film.lines[0].words.at(-1).end,
      'it makes room while the first sentence is spoken',
    );
    expectNoJump(film, browser);
    expectUnmoved(film, server, comes + 1);
    same(problemsOf(film), []);
  });
}

test('opening: the room is made once for all that comes, not once for each', () => {
  const { film, browser } = browserWithOthers(FORMS['a row that is shown with one thing in it'], 4);

  const rooms = roomsMade(film);
  same(rooms.length, 1);
  same(scalesOf(film).length, 2);
  expectUnmoved(film, browser, rooms[0].t + film.paceAt(rooms[0].t) + 0.05);
});

test('opening: a second move is made when the same things would stand at the edge for long, and the size changes only once', () => {
  let ann;
  let bob;
  const film = build(() => {
    ann = box('Ann', { icon: 'person', sub: 'A7' });
    bob = box('Bob', { icon: 'person', sub: 'none' });
    const people = col(ann);
    const stage = row(people);
    show(stage);
    say`${words(6)}.`;
    say`One two ${() => people.add(bob)}three four. ${words(14)}.`;
    say`One two ${() => stage.add(code('a line of code that is half as wide as the frame'))}three four.`;
    say`${words(14)}.`;
  });

  const [first, second, ...others] = roomsMade(film);
  same(others, []);
  same(scalesOf(film).length, 2);
  for (const t of [first.t - 0.1, second.t - 0.1])
    near(middleX(placeAt(film, ann, t)), MIDDLE_X, 230, `at ${t.toFixed(1)} s`);
  expectUnmoved(film, bob, second.t + film.paceAt(second.t) + 0.05);
});

test('opening: what comes in the first sentence has its place while the picture makes room, and nobody passes over it', () => {
  let browser;
  let server;
  const film = build(() => {
    browser = box('browser', { icon: 'globe' });
    server = box('server', { icon: 'server' });
    const all = row(browser);
    show(all);
    say`One two three four five six ${() => all.add(server)}seven eight nine.`;
    for (const name of ['a', 'b', 'c']) say`One two ${() => all.add(box(name))}three.`;
  });

  ok(roomsMade(film).length > 0, 'it does not make room');
  for (const t of momentsBetween(0, film.duration, 0.05)) {
    const [one, two] = [browser, server].map((thing) => placeAt(film, thing, t));
    if (two.here > 0.05) ok(right(one) <= two.x, `they touch at ${t.toFixed(2)} s`);
  }
});

test('opening: a picture that is nearly complete, or whose opening is short, has its room from the start', () => {
  let a;
  const nearly = build(() => {
    a = box('a');
    const all = row(a, box('b'), box('c'));
    show(all);
    say`${words(12)}.`;
    say`One two ${() => all.add(box('d'))}three four.`;
  });
  same(nearly.pictures[0].glides, []);
  expectUnmoved(nearly, a);

  const short = build(() => {
    a = box('a');
    const all = row(a);
    show(all);
    say`One ${() => all.add(box('b'), box('c'), box('d'))}two three four five six.`;
  });
  same(short.pictures[0].glides, []);
  expectUnmoved(short, a);
});

test('opening: what stays from the picture before does not grow only to shrink again', () => {
  const film = build(() => {
    const browser = box('browser', { icon: 'globe' });
    show(
      row(browser, ...['a', 'b', 'c', 'd', 'e', 'f'].map((name) => box(name, { icon: 'server' }))),
    );
    say`${words(12)}.`;
    const all = row(browser);
    say`${() => show(all)}${words(12)}.`;
    say`One two ${() => all.add(...['g', 'h', 'i', 'j', 'k', 'l'].map((name) => box(name, { icon: 'server' })))}three four.`;
  });

  const scales = scalesOf(film);
  const rises = scales.filter((k, i) => i > 0 && k > scales[i - 1] && scales[i + 1] < k);
  same(rises, []);
});

test('opening: a layout that nobody has come into yet does not push what is there off the middle', () => {
  let browser;
  const film = build(() => {
    browser = box('browser', { icon: 'globe' });
    const way = col();
    const servers = col();
    show(row(browser, way, servers));
    say`${words(10)}.`;
    say`One two ${() => way.add(text('Wi-Fi'))}three four.`;
    say`One two ${() => servers.add(box('server'), list(['a', 'b', 'c']))}three four.`;
  });

  near(middleX(placeAt(film, browser, 1)), MIDDLE_X, 1);
  near(middleY(placeAt(film, browser, 1)), MIDDLE_Y, 1);
});
