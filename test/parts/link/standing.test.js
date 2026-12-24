// A line that stands: it keeps its way when something is added to the picture, and has its room from the start.
import { test } from 'node:test';
import { add, box, col, link, row, say, show } from 'onword';
import { ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { wayAt } from '../../support/links.js';
import { bottom, momentsBetween, placeAt, right } from '../../support/probe.js';

test('link: the sides of a line are free of what comes later, where that costs little', () => {
  let line;
  const film = build(() => {
    const deployment = box('Deployment');
    const pods = ['pod 1', 'pod 2', 'pod 3'].map((name) => box(name));
    const nodes = pods.map((pod, i) => row(pod, { label: `node ${i + 1}` }));
    const more = box('pod 4');
    line = link(deployment, pods[0]);
    show(col(row(...nodes), deployment), link(deployment, pods[1]));
    say`One ${() => add(line)}two three four five six.`;
    say`One ${() => {
      nodes[0].add(more);
      add(link(deployment, more));
    }}two three four five six.`;
  });
  const sides = line.plan.map(({ legs: [{ from, to }] }) => `${from} to ${to}`);
  same([...new Set(sides)], ['top to bottom']);
  same(problemsOf(film), []);
});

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
