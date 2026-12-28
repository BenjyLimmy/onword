// A part that is wide goes near the edges of the picture, and two of them share its height.
import { test } from 'node:test';
import { box, col, say, show, text } from 'onword';
import { part } from '../../src/part/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { bottom, cueAt, momentsBetween, placeAt, right } from '../support/probe.js';

const plate = part('plate', {
  wide: true,
  size: () => ({ w: 1840, h: 476, min: [1840, 300], max: [1840, 900] }),
  draw(pen, s) {
    pen.rect(0, 0, s.w, s.h, { fill: 'sunk' });
  },
});

/** A box alone, then one plate, then two in a column, then the box again. */
const filmOfTwo = () => {
  const things = {};
  things.film = build(() => {
    things.before = box('before');
    things.a = plate();
    things.b = plate();
    show(things.before);
    say`One two three four five six.`;
    say`One ${() => show(things.a)}two three four five six seven eight nine ten.`;
    say`One ${() => show(col(things.a, things.b))}two three four five six seven eight nine ten.`;
    say`One ${() => show(things.before)}two three four five six.`;
  });
  return things;
};

test('layout: two wide parts in a column go to 40 px from the edges, share the height, and leave room for captions', () => {
  const { film, a, b } = filmOfTwo();
  same(problemsOf(film), []);

  const t = cueAt(film, 3, 'two') - 0.1;
  const [above, below] = [a, b].map((one) => placeAt(film, one, t));
  for (const place of [above, below]) {
    near(place.x, 40, 0.1);
    near(right(place), 1880, 0.1);
    near(place.k, 1, 0.001, 'the scale is');
  }
  near(above.y, 40, 0.1);
  near(below.y - bottom(above), 24, 0.1, 'px between them:');
  near(above.h, below.h, 0.1);
  near(bottom(below), 1016, 0.1);
});

test('layout: the second wide part comes only when the first has given the room, and the first never jumps', () => {
  const { film, a, b } = filmOfTwo();
  const [from, to] = [cueAt(film, 1, 'two') + 2, cueAt(film, 3, 'two') - 0.1];
  let last = placeAt(film, a, from);
  ok(last.h > 880, `alone it is only ${last.h} px high`);
  for (const t of momentsBetween(from, to, 1 / 30)) {
    const [above, below] = [a, b].map((one) => placeAt(film, one, t));
    if (below.here > 0.05)
      ok(bottom(above) <= below.y + 6, `at ${t.toFixed(2)} s they lie on each other`);
    ok(last.h - above.h < 90, `at ${t.toFixed(2)} s it jumps by ${last.h - above.h} px`);
    last = above;
  }
});

test('layout: a picture without a wide part stands where it stood without one in the film', () => {
  const { film, before } = filmOfTwo();
  let alone;
  const plain = build(() => {
    alone = box('before');
    show(alone);
    say`One two three four five six.`;
  });
  const own = placeAt(plain, alone, 1);
  same(placeAt(film, before, 1), own);
  same(placeAt(film, before, film.duration), own);
});

test('layout: a text over a wide part takes its own room, and the part the rest', () => {
  let title;
  let one;
  const film = build(() => {
    title = text('what can go wrong');
    one = plate();
    show(col(title, one));
    say`One two three four five six.`;
  });
  same(problemsOf(film), []);
  const [above, below] = [title, one].map((thing) => placeAt(film, thing, 1));
  ok(above.y >= 40 && bottom(above) < below.y, 'the text lies on it');
  ok(bottom(below) <= 1016.1, `it ends at ${bottom(below)}`);
});
