// What refuses a film only when the voice is faster or slower than the estimate.
import { test } from 'node:test';
import { custom, film as filmOf, pause, say, show } from 'onword';
import { examine, refusedAtOtherPaces, verdict } from '../../src/check/index.js';
import { same } from '../support/assert.js';
import { expectText } from '../support/problems.js';

const PARCEL = {
  w: 1700,
  h: 500,
  name: 'the road',
  state: { sent: 0, seen: 0 },
  draw(pen, s) {
    pen.text('parcel', 200 + 1200 * s.sent, 250, { size: 60 });
    pen.circle(850, 100, 40, { fill: 'red', alpha: s.seen });
  },
};

/** What other paces refuse of a film that passes with estimated times. */
function refusedWith(body) {
  const made = filmOf('t', body);
  const film = made.build();
  same(verdict(examine(film)).problems, [], 'refused already:');
  return refusedAtOtherPaces(made, film);
}

test('other paces: a movement as long as the words is told of when they leave too little to a faster voice', () => {
  const found = refusedWith(() => {
    const road = custom(PARCEL);
    show(road);
    say`A parcel ${() => road.to({ sent: 1 })}goes along the whole of the ${() => road.to({ seen: 1 })}road to the other end of it.`;
  });
  same(
    found.map(({ pace }) => pace),
    ['faster'],
  );
  expectText(found[0].what, /nobody can follow that/);
});

test('other paces: a film whose changes have time to spare is told nothing', () => {
  const found = refusedWith(() => {
    const road = custom(PARCEL);
    show(road);
    say`A parcel ${() => road.to({ sent: 1 }, { d: 2 })}goes along the whole of the road to the other end of it.`;
    pause(1);
    say`And there it stays for now.`;
  });
  same(found, []);
});
