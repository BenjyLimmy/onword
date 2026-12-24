// Things that change places go round each other, or out of the picture and in again.
import { test } from 'node:test';
import { box, code, col, custom, list, row, say, show } from 'onword';
import { travels } from '../../src/check/travels.js';
import { ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { overlapPx } from '../support/places.js';
import { momentsBetween, placeAt } from '../support/probe.js';

/** The moments from the first cue on, until everything stands again. */
const momentsOfTheChange = (film) => {
  const [{ from }] = film.cues;
  return momentsBetween(from, from + 1.5, 0.04);
};

/** When two things lie more than so many px on each other while both are seen. */
const meetings = (film, one, other, px) =>
  momentsOfTheChange(film).filter((t) => {
    const [a, b] = [placeAt(film, one, t), placeAt(film, other, t)];
    return a.here * b.here > 0.2 && overlapPx(a, b) > px;
  });

const leastSeen = (film, thing) =>
  Math.min(...momentsOfTheChange(film).map((t) => placeAt(film, thing, t).here));

test('detour: two that change sides do not slide through each other: one goes out and comes in, the other travels', () => {
  let apple;
  let banana;
  const film = build(() => {
    apple = box('apple');
    banana = box('banana');
    show(row(apple, banana));
    say`One ${() => show(row(banana, apple))}two three four five.`;
  });

  same(meetings(film, apple, banana, 12), [], 'they meet');
  const seen = [leastSeen(film, apple), leastSeen(film, banana)];
  ok(Math.min(...seen) < 0.05 && Math.max(...seen) > 0.99, `seen of them: ${seen}`);

  const [appleAfter, bananaAfter] = [placeAt(film, apple, 3), placeAt(film, banana, 3)];
  ok(appleAfter.here > 0.99 && bananaAfter.here > 0.99, 'one of them is gone in the end');
  ok(appleAfter.x > bananaAfter.x, 'they did not change sides');
});

test('detour: where one bend keeps clear of the others, a thing takes it and stays in sight', () => {
  let server;
  let users;
  const film = build(() => {
    server = box('server', { size: 'l' });
    users = list(['ivy', 'zoe', 'gus']);
    show(col(server, users));
    say`One ${() => show(row(server, users))}two three four five.`;
  });

  same(meetings(film, server, users, 30), [], 'the list slides over the box');
  ok(leastSeen(film, users) > 0.99 && leastSeen(film, server) > 0.99, 'one of them went out');
});

test('detour: what goes from one frame into another is seen all the way', () => {
  let pod;
  const film = build(() => {
    pod = box('pod');
    const node2 = row(box('other'), { label: 'node 2' });
    show(row(row(pod, { label: 'node 1' }), node2));
    say`One ${() => node2.insert(1, pod)}two three four five.`;
  });

  ok(leastSeen(film, pod) > 0.99, 'the pod went out on its way');
});

test('detour: what has a free way goes straight', () => {
  let web;
  const film = build(() => {
    web = box('web');
    show(web);
    say`One ${() => show(row(web, box('new')))}two three four five.`;
  });

  same(web.homes.flatMap((home) => [home.bend, home.hop]).filter(Boolean), []);
  same(problemsOf(film), []);
});

test('detour: what cannot keep clear, because both are too large to go out, is named', () => {
  const source = Array.from({ length: 12 }, (_, i) => `line ${i} of a long file`).join('\n');
  const film = build(() => {
    const left = code('js', source);
    const right = code('js', source.replaceAll('line', 'row'));
    show(row(left, right));
    say`One ${() => show(row(right, left))}two three four five.`;
  });

  const found = problemsOf(film).filter((what) => /pass over each other/.test(what));
  ok(
    found.length === 1 && /cannot be read for \d\.\d s/.test(found[0]),
    found.join() || 'not named',
  );
});

test('detour: what would have too long a way goes out and comes in', () => {
  let web;
  const film = build(() => {
    web = box('web');
    const drawing = custom({ w: 1300, h: 60, draw() {} });
    show(row(web, drawing));
    say`One ${() => show(row(drawing, web))}two three four five six.`;
  });

  const ways = travels(film).filter((way) => way.node === web);
  ok(web.isHopping, 'it does not go out');
  ok(!ways.some((way) => way.far > 700), `it goes ${ways.map((way) => Math.round(way.far))} px`);
});
