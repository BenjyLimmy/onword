// How things gather pace and come to rest: every way begins at 0, ends at 1, and never goes past either.
import { test } from 'node:test';
import { board, say, show } from 'onword';
import { linear, out, smooth, travel } from '../../src/time/index.js';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';

/** The least difference of two numbers just below 1. */
const HAIR = 2 ** -53;
/** Shares of the time close to both ends, where a sum that is rounded can pass them, and between. */
const SHARES = Array.from({ length: 20_000 }, (_, i) => [
  1 - i * HAIR,
  1 - i * 1e-9,
  i * HAIR,
  i / 20_000,
]).flat();

for (const [name, ease] of Object.entries({ smooth, out, linear, travel }))
  test(`easing: ${name} ends at 1, and nothing is ever past an end`, () => {
    same([ease(0), ease(1)], [0, 1]);
    const past = SHARES.filter((p) => ease(p) > 1 || ease(p) < 0);
    same(past.length, 0, `for a share of ${past[0]} it is ${ease(past[0] ?? 0)}:`);
  });

test('easing: a card at the very end of its last way on a board is drawn', () => {
  let map;
  const film = build(() => {
    map = board({
      a: { at: [1, 1] },
      b: { at: [2, 1] },
      'a -> b': {},
      job: { card: 'job', in: 'a' },
    });
    show(map);
    say`one two three four ${() => map.to({ job: { in: 'b' } })}five six seven eight nine ten.`;
  });
  const { t, d } = film.events.find(({ kind }) => kind === 'journey');
  for (let i = 1; i < 400; i++) {
    film.frame(t + d * (1 - i * 3e-9));
    const { trip } = map.things.get('job').s;
    ok(trip <= 1, `the first way is gone ${trip} times`);
  }
  same(film.problems, []);
});

test('easing: a way that is counted a hair too far is still the last one', () => {
  let map;
  const film = build(() => {
    map = board({
      a: { at: [1, 1] },
      b: { at: [2, 1] },
      'a -> b': {},
      job: { card: 'job', in: 'a' },
    });
    show(map);
    say`one two three four ${() => map.to({ job: { in: 'b' } })}five six seven eight nine ten.`;
  });
  film.frame(film.duration - 0.1);
  const card = map.things.get('job');
  same(card.stand({ ...card.s, trip: 1 + 2e-15 }), null, 'it stands');
});
