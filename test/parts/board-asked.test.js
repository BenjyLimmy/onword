// board: what has left is still known, and the signs of a card and a plate have room.
import { test } from 'node:test';
import { board, custom, say, show } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { placeAt } from '../support/probe.js';

const LONG = 'and it goes on for so many words that all of it is over by now.';

test('board: a drawing over it finds a thing that has left, and one that comes again', () => {
  const widths = new Map();
  let map;
  const film = build(() => {
    map = board({
      a: { at: [1, 1] },
      b: { at: [2, 1], holds: ['x'] },
      job: { card: 'job', in: 'a' },
    });
    const over = custom({
      w: 1920,
      h: 1080,
      draw(pen, s) {
        for (const name of ['a', 'b', 'x'])
          widths.set(`${name} ${s.t.toFixed(1)}`, s.of(map.at(name)));
        pen.circle(60, 60, 20, { fill: 'red' });
      },
    });
    show(map, over);
    say`Now ${() => map.to({ b: null, job: { at: [2, 1] } })}it leaves, ${LONG}`;
    say`Then ${() => map.to({ b: { at: [2, 1], holds: ['x'] }, job: null })}it is there again, ${LONG}`;
  });
  same(problemsOf(film), []);
  film.frame(0.5);
  const back = film.duration - 0.5;
  film.frame(back);
  const at = (name, t) => widths.get(`${name} ${t.toFixed(1)}`);
  same(Math.round(at('b', back).w), Math.round(at('b', 0.5).w));
  ok(at('x', 0.5).w > 100);
  near(at('a', 0.5).w, placeAt(film, map.things.get('a'), 0.5).w, 0.01);
});

test('board: what has left can be asked for, and a mark on it is told', () => {
  let map;
  const film = build(() => {
    map = board({ a: { at: [1, 1] }, b: { at: [2, 1] } });
    show(map);
    say`Now ${() => map.to({ b: null })}it leaves, ${LONG}`;
    say`And now ${() => map.mark('b')}it is spoken of, ${LONG}`;
  });
  const told = problemsOf(film);
  same(told.length, 1);
  ok(/"?'?b'?"? is not in the picture here/.test(told[0]), told[0]);
});

test('board: the tick of a card stands beside its word, and the name of a plate leaves the cross its room', () => {
  let map;
  const film = build(() => {
    map = board(
      {
        store: { at: [1, 1], holds: ['row'] },
        job: { card: 'parent 12', in: 'row' },
        other: { x: 1500, y: 500, w: 380, h: 200, name: 'another phone' },
      },
      { letters: 1 },
    );
    show(map);
    say`Now ${() => map.to({ job: { state: 'ok' }, other: { state: 'no' } })}it is so, ${LONG}`;
  });
  same(problemsOf(film), []);
  const at = film.duration - 0.1;
  const items = inspect(film.frame(at));
  for (const [word, key] of [
    ['parent 12', 'job'],
    ['another phone', 'other'],
  ]) {
    const { x1 } = items.find(({ text: written }) => written === word);
    const own = placeAt(film, map.at(key), at);
    const signs = items.filter(
      ({ kind, x0, y0 }) =>
        kind === 'circle' &&
        x0 > own.x &&
        x0 < own.x + own.w &&
        y0 > own.y - 20 &&
        y0 < own.y + own.h,
    );
    ok(signs.length > 0, `${word} has no sign`);
    for (const { x0 } of signs) ok(x0 >= x1 - 1, `the sign begins at ${x0}, ${word} ends at ${x1}`);
    ok(x1 < own.x + own.w);
  }
});
