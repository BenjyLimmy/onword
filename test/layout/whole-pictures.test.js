// Several whole pictures over each other: what stands in each of them has its place.
import { test } from 'node:test';
import { board, box, custom, say, show } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { clearWordsAt, placeAt } from '../support/probe.js';

const LONG = 'and it goes on for so many words that all of it is over by now.';

/** A board with a drawing, cells and code on it, and a drawing of the whole picture under or over it. */
function underAnother(order, change = () => null) {
  let map;
  const film = build(() => {
    map = board({
      a: { at: [1, 1] },
      dial: { draw: (pen) => pen.text('mine', 100, 100, { size: 60 }), w: 200, h: 200, at: [2, 1] },
      source: { code: 'const a = 1;', at: [1, 2] },
      seats: { cells: 6, at: [2, 2] },
    });
    const over = custom({
      w: 1920,
      h: 1080,
      name: 'over it',
      draw: (pen, s) => pen.circle(s.of(map.at('a')).x, 60, 20, { fill: 'red' }),
    });
    show(...order(map, over));
    say`Now ${() => change(map)}it is said, ${LONG}`;
  });
  return { film, map };
}

const alone = underAnother((map) => [map]);
for (const [name, order] of [
  ['over a board', (map, over) => [map, over]],
  ['under a board', (map, over) => [over, map]],
])
  test(`a drawing ${name} leaves what stands on the board where it is`, () => {
    const { film, map } = underAnother(order);
    const t = film.duration - 0.1;
    same(clearWordsAt(film, t).toSorted(), clearWordsAt(alone.film, t).toSorted());
    for (const key of ['dial', 'source', 'seats']) {
      const [here, there] = [
        placeAt(film, map.at(key), t),
        placeAt(alone.film, alone.map.at(key), t),
      ];
      ok(here.w > 50, `${key} is ${here.w} px wide`);
      same(here, there);
    }
  });

test('a drawing over a board leaves what comes on the board later its place', () => {
  const later = {
    draw: (pen) => pen.text('later', 100, 100, { size: 60 }),
    w: 200,
    h: 200,
    at: [3, 1],
  };
  const { film } = underAnother(
    (map, over) => [map, over],
    (map) => map.to({ later }),
  );
  ok(clearWordsAt(film, film.duration - 0.1).includes('later'));
});

test('a part that is put into a drawing stands there with another drawing over it', () => {
  let one;
  const film = build(() => {
    const road = custom({
      w: 1920,
      h: 1080,
      places: { end: [1500, 300] },
      draw: (pen) => pen.line(100, 300, 1400, 300, { stroke: 'ink' }),
    });
    one = box('store');
    road.at('end').put(one);
    show(
      road,
      custom({ w: 1920, h: 1080, draw: (pen) => pen.circle(200, 800, 50, { fill: 'red' }) }),
    );
    say`This is the road, ${LONG}`;
  });
  const { x, w, here } = placeAt(film, one, 3);
  ok(w > 100 && here === 1);
  near(x + w / 2, 1500, 1);
});
