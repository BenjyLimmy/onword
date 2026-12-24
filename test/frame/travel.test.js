// What stays in the picture, or goes from one part into another, travels and is seen all the way.
import { test } from 'node:test';
import { add, box, col, link, row, say, show, text } from 'onword';
import { part } from '../../src/part/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { distance, expectNoJump, placesOf } from '../support/movement.js';
import { cueAt, momentsBetween, pictureSetsOut, placeAt, textsAt } from '../support/probe.js';

const TRAY_PAD_PX = 20;

/** The smallest container: things in a line, taken out and put in. */
const tray = part('tray', {
  args: ['items'],
  framed: true,
  make({ items }) {
    this.setKids(items);
  },
  size: (_pen, { kids }) => ({
    w: kids.reduce((sum, kid) => sum + kid.w + TRAY_PAD_PX, TRAY_PAD_PX),
    h: Math.max(100, ...kids.map((kid) => kid.h)) + 2 * TRAY_PAD_PX,
  }),
  arrange(_pen, { kids }) {
    let x = TRAY_PAD_PX;
    return kids.map((kid) => {
      const place = { x, y: TRAY_PAD_PX };
      x += kid.w + TRAY_PAD_PX;
      return place;
    });
  },
  draw(pen, { w, h }) {
    pen.rect(0, 0, w, h, { stroke: 'line' });
  },
  verbs: {
    take(i) {
      return this.unkid(this.kids[i - 1]);
    },
    put(thing) {
      return this.kid(thing);
    },
  },
});

test('travel: the same object in the next picture travels, never leaves', () => {
  let a;
  const film = build(() => {
    a = box('a');
    const [b, c] = [box('b'), box('c')];
    show(row(a, b, c));
    say`One ${() => show(col(a, row(b, c)))}two three four five.`;
  });
  const setsOut = pictureSetsOut(film, 0, 'two');

  ok(
    placesOf(film, a, setsOut - 0.1, setsOut + 1).every((place) => place.here > 0.999),
    'it faded',
  );
  const [before, after] = [placeAt(film, a, setsOut), placeAt(film, a, setsOut + 1)];
  ok(distance(before, after) > 150, 'it did not move');
  expectNoJump(film, a, setsOut - 1 / 60, setsOut + 1);
});

test('travel: an item taken from one part and given to another travels there', () => {
  let left;
  let right;
  let item;
  const film = build(() => {
    item = box('x');
    left = tray([box('a'), item]);
    right = tray([box('b')]);
    show(row(left, right));
    say`One ${() => right.put(left.take(2))}two three four five.`;
  });
  const setsOut = cueAt(film, 0, 'two');

  const [before, underway, after] = [0, 0.4, 1].map((later) =>
    placeAt(film, item, setsOut + later),
  );
  ok(before.x < underway.x && underway.x < after.x, 'not between the two');
  near(underway.here, 1, 0.001);
  ok(after.x > placeAt(film, right, setsOut + 1).x, 'it is not in the other tray');
  same(left.kids.length + right.kids.length, 3);
});

test('travel: the sources of a new thing go to it and become it; a copy leaves its source there', () => {
  let a;
  let made;
  let copy;
  const film = build(() => {
    a = box('a');
    const b = box('b');
    made = box('c');
    copy = box('d');
    show(row(a, b));
    say`One ${() => add(made, { from: [a, b] })}two three four five. ${() => add(copy, { from: made, copy: true })}Six seven eight nine.`;
  });
  same(film.flights.length, 3);
  const { t: setsOut } = film.flights[0];

  near(placeAt(film, a, setsOut + 0.05).here, 0);
  near(placeAt(film, made, setsOut + 0.3).here, 0);
  same(
    textsAt(film, setsOut + 0.3).filter((item) => ['a', 'b'].includes(item.text)).length,
    2,
    'the sources on their way:',
  );
  near(placeAt(film, made, setsOut + 0.8).here, 1);

  near(placeAt(film, made, film.duration).here, 1);
  near(placeAt(film, copy, film.duration).here, 1);
});

test('travel: a list cut in two: the second half goes to its new part', () => {
  let second;
  let third;
  const film = build(() => {
    second = box('x');
    third = box('y');
    const whole = tray([box('a'), second, third]);
    show(whole);
    say`One ${() => {
      const [first, ...rest] = whole.kids;
      whole.setKids([first]);
      add(tray(rest));
    }}two three four five.`;
  });
  const setsOut = cueAt(film, 0, 'two');

  for (const t of momentsBetween(setsOut, setsOut + 1, 0.1))
    near(placeAt(film, second, t).here, 1, 0.05, `at ${t}`);
  ok(
    placeAt(film, second, setsOut + 0.4).x < placeAt(film, second, setsOut + 0.9).x,
    'it does not travel',
  );
  near(placeAt(film, third, film.duration).here, 1);
});

test('travel: a part sent along a link opens where it is shown next', () => {
  let card;
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    card = col(text('name'), text('key'), { label: 'card' });
    const line = link(a, b);
    show(row(a, b));
    say`One ${() => line.send(card)}two three four five six ${() => show(row(card, b))}seven eight nine.`;
  });
  const shown = cueAt(film, 0, 'seven');

  for (const { here } of placesOf(film, card, shown - 0.3))
    ok(here > 0.99, `it is ${here} there, shown at ${shown}`);
  for (const line of card.kids)
    near(
      Math.min(...placesOf(film, line, shown - 0.3).map((place) => place.here)),
      1,
      0.01,
      line.title,
    );
  ok(placeAt(film, card, shown).k < placeAt(film, card, film.duration).k, 'it does not grow');
  same(problemsOf(film), []);
});
