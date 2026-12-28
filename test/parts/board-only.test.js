// board: a picture with only some of its things, whole and large, and the camera near several of them.
import { test } from 'node:test';
import { board, say, show } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { textsAt } from '../support/probe.js';

const LONG = 'and that takes so many words that all is over by now.';
const map = () =>
  board({
    phone: { at: [1, 1], icon: 'phone' },
    server: { at: [2, 1], sub: 'signs what may be sent' },
    storage: { at: [3, 1], holds: ['arrivals', 'family'] },
    queue: { at: [2, 2] },
    worker: { at: [3, 2], runs: ['check(file)', 'copy(file)', 'done(file)'], ran: 1 },
    'phone -> storage': {},
    'arrivals -> queue': {},
    'queue -> worker': { state: 'ghost' },
    video: { card: '7f3a', in: 'arrivals' },
    report: { card: 'new file', in: 'queue' },
    note: { words: 'it may come twice' },
  });

/** The whole map, and then only these things of it, after some changes. */
function closer(names, change = () => {}, make = map) {
  let [all, few] = [];
  const film = build(() => {
    all = make();
    show(all);
    say`This is the whole of it, ${LONG}`;
    say`Now ${() => {
      change(all);
      few = all.only(names);
      show(few);
    }}only some of it, ${LONG}`;
  });
  return { film, all, few };
}

test('board: only() is another board with these things, what is in them and the ways between them', () => {
  const { film, all, few } = closer(['queue', 'worker'], (one) => one.to({ worker: { ran: 2 } }));
  same(problemsOf(film), []);
  same(Object.keys(few.scene).sort(), ['queue', 'queue -> worker', 'report', 'worker']);
  same([few.scene.worker.ran, few.scene['queue -> worker'].state], [2, 'ghost']);
  same(
    [few.scene.queue.at, few.scene.worker.at],
    [
      [1, 1],
      [2, 1],
    ],
  );
  same(Object.keys(all.scene).length, 11);
  const sizeAt = (t) => textsAt(film, t).find(({ text }) => text === 'worker').size;
  const [whole, close] = [sizeAt(1), sizeAt(film.duration - 0.2)];
  ok(close > 1.25 * whole, `the words have ${whole} px on the map and ${close} px alone`);
  for (const item of inspect(film.frame(film.duration - 0.2)))
    ok(item.x0 >= 0 && item.x1 <= 1920 && item.y0 >= 0 && item.y1 <= 1080, 'nothing is cut');
});

test('board: only() takes a row or a card for the plate in which it is, and rows that stay stand below each other', () => {
  const { film, few } = closer(['video', 'server', 'worker']);
  same(problemsOf(film), []);
  same(few.scene.storage.at, [2, 1]);
  same(few.scene.server.at, [1, 1]);
  same(few.scene.worker.at, [2, 2]);
  same(few.scene.video.in, 'arrivals');
});

test('board: only() gives what had px of its own a column and a row, by where it stood', () => {
  const own = () =>
    board({
      wide: { x: 960, y: 200, w: 1500, h: 200 },
      left: { x: 400, y: 700, w: 400, h: 300 },
      right: { x: 1400, y: 720, w: 400, h: 300 },
      far: { x: 960, y: 980, w: 300, h: 110 },
      'left -> right': {},
    });
  const { film, few } = closer(['wide', 'left', 'right'], undefined, own);
  same(problemsOf(film), []);
  same(
    ['wide', 'left', 'right'].map((name) => few.scene[name].at),
    [
      [[1, 2], 1],
      [1, 2],
      [2, 2],
    ],
  );
});

test('board: only() with a name that is not there: told', () => {
  const told = problemsOf(closer(['quue', 'worker']).film);
  ok(
    told.some((text) => /has no 'quue' now/.test(text)),
    told.join('\n'),
  );
});
