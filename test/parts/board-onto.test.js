// board: a card that falls on another one and takes its place.
import { test } from 'node:test';
import { board, say, show } from 'onword';
import { ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { middle, momentsBetween, placeAt, textsAt } from '../support/probe.js';

const LONG = 'and it goes on for so many words that all of it is over by now.';

/** A store with one copy, on which a second one falls. */
function falling(second, options) {
  let map;
  const film = build(() => {
    map = board({
      arrivals: { at: [1, 1] },
      shown: { at: [2, 1] },
      'arrivals -> shown': {},
      x: { card: '7f3a', in: 'arrivals' },
      y: { card: '7f3a', in: 'shown', sub: 'copy', state: 'ok' },
    });
    show(map);
    say`Now ${() => map.to(second, options)}it comes again, ${LONG}`;
  });
  return { film, map };
}

test('board: a card that falls onto another one stands exactly where that one stood, and that one is gone', () => {
  const { film, map } = falling({ y2: { card: '7f3a', onto: 'y' } }, { move: { y2: 'x' } });
  same(problemsOf(film), []);
  const { t, d } = film.events.find(({ kind }) => kind === 'journey');
  const [before, after] = [t - 0.05, film.duration - 0.05];
  const there = middle(
    placeAt(
      film,
      map.kids.find(({ key }) => key === 'y2'),
      after,
    ),
  );
  const all = (at) =>
    textsAt(film, at).map(({ text, x0, y0 }) => [text, Math.round(x0), Math.round(y0)]);
  same(all(after), all(before), 'the picture is as it was');
  ok(there.every((v) => v > 0));
  for (const at of momentsBetween(t, t + d - 0.02, 0.1)) {
    const copies = textsAt(film, at).filter(({ text }) => text === 'copy');
    ok(copies.length >= 1, `the first copy is not there at ${at.toFixed(2)} s`);
  }
  same(Object.keys(map.scene).includes('y'), false);
});

test('board: what falls onto another card may look otherwise', () => {
  const { film } = falling(
    { y2: { card: '2c90', onto: 'y', sub: 'newer' } },
    { move: { y2: 'x' } },
  );
  same(problemsOf(film), []);
  const words = textsAt(film, film.duration - 0.05).map(({ text }) => text);
  same(
    ['2c90', 'newer', 'copy'].map((word) => words.includes(word)),
    [true, true, false],
  );
});

test('board: a card falls only onto another card', () => {
  const { film } = falling({ y2: { card: '7f3a', onto: 'shown' } });
  const [text] = problemsOf(film);
  ok(/'y2' falls onto 'shown', and that is no other card/.test(text), text);
});
