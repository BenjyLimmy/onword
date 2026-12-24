// A line that stands: it keeps its way when something is added to the picture, and has its room from the start.
import { test } from 'node:test';
import { box, link, row, say, show } from 'onword';
import { ok } from '../../support/assert.js';
import { build } from '../../support/build.js';
import { wayAt } from '../../support/links.js';
import { bottom, momentsBetween, placeAt, right } from '../../support/probe.js';

test('link: while a line turns to other sides it does not run through its two things', () => {
  let things;
  let line;
  const film = build(() => {
    const [a, b, middle] = ['a', 'b', 'middle'].map((name) => box(name));
    things = [a, b];
    const cards = row(a, b);
    line = link(a, b);
    show(cards, line);
    say`One two ${() => cards.insert(2, middle)}three four five six seven.`;
  });
  const isInside = ([x, y], place) =>
    x > place.x + 2 && x < right(place) - 2 && y > place.y + 2 && y < bottom(place) - 2;
  for (const t of momentsBetween(0.1, film.duration, 0.02)) {
    const places = things.map((thing) => placeAt(film, thing, t));
    const lost = wayAt(film, line, t).find((point) => places.some((p) => isInside(point, p)));
    ok(!lost, `at ${t.toFixed(2)} it is at ${lost}`);
  }
});
