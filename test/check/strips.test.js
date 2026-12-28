// The rows of frames for look --strips.
import { test } from 'node:test';
import { box, link, row, say, show } from 'onword';
import { strips } from '../../src/check/index.js';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { wordsAt } from '../support/probe.js';

/** One sentence in which nothing happens but the picture, one with a letter on its way, one with a new state. */
function wayFilm() {
  const [a, b] = [box('sender'), box('store')];
  const way = link(a, b);
  show(row(a, b), way);
  say`One two three four five.`;
  say`Now ${() => way.send('letter')}one two three four five six.`;
  say`Then ${() => a.set({ state: 'no' })}one two three ${() => b.to('full')}four five six seven.`;
}

test('strips: a row for each sentence in which something goes or changes, and none for the others', () => {
  const film = build(wayFilm);
  same(
    strips(film).map((strip) => strip.row.n),
    [2, 3],
  );
});

test('strips: the frames go from before the first change to after the last one', () => {
  const film = build(wayFilm);
  const [way, states] = strips(film);
  const isOnWay = way.times.map((t) => wordsAt(film, t).includes('letter'));
  same([isOnWay[0], isOnWay[2]], [false, true]);
  ok(
    way.times.every((t, i) => !i || t > way.times[i - 1]),
    way.times.join(),
  );
  same(wordsAt(film, states.times[0]).includes('full'), false);
  ok(wordsAt(film, states.times.at(-1)).includes('full'));
  const own = film.events.filter((e) => e.kind === 'change' && e.cue?.line === 2);
  const [first, last] = own.map((e) => [e.t, e.t + e.d]);
  const within = ([from, to]) => states.times.filter((t) => t >= from && t <= to).length;
  ok(within(first) && within(last), 'no frame lies in one of the two changes');
});

test('strips: the window holds what changes and has the shape of the frame', () => {
  const film = build(wayFilm);
  for (const { window } of strips(film)) {
    const [x, y, w] = window;
    ok(w >= 960 && w <= 1920, `${w} px wide`);
    ok(x >= 0 && y >= 0 && x + w <= 1920.01 && y + (w * 9) / 16 <= 1080.01, window.join());
  }
});

test('strips: of a stretch only the sentences in which something changes there', () => {
  const film = build(wayFilm);
  const [way, states] = strips(film);
  same(strips(film, { from: 0, to: way.times.at(-1) }).length, 1);
  same(strips(film, { from: states.times[0], to: film.duration })[0].row.n, 3);
  same(strips(film, { from: 0, to: 0.5 }), []);
});
