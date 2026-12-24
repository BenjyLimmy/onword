// A line that stands: it keeps its way when something is added to the picture, and has its room from the start.
import { test } from 'node:test';
import { add, box, col, link, list, number, row, say, show } from 'onword';
import { ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { wayAt } from '../../support/links.js';
import { bottom, momentsBetween, placeAt, right } from '../../support/probe.js';

/** The points of a way as an offset from the thing where it begins, on whole px: the picture itself may move. */
const wayFrom = (film, line, t) => {
  const { x, y } = placeAt(film, line.ends[0], t);
  return wayAt(film, line, t).map(([a, b]) => [Math.round(a - x), Math.round(b - y)]);
};

/** The second at which a cue has come to rest. */
const after = (film, i) => film.cues[i].settled + 0.3;

/** A client that reaches the second of two stores past a list of names; `next(picture)` says what comes then. */
const pastTheNames = (next, options) => {
  const made = {};
  made.film = build(() => {
    const client = box('client', { icon: 'server' });
    const names = list(['store 1', 'store 2'], { label: 'names' });
    const [one, two] = ['store 1', 'store 2'].map((label) => list([], { label, capacity: 2 }));
    const picture = col(row(client, names, col(one, two)));
    made.line = link(client, two, { label: 'open connection', ...options });
    show(picture, link(client, names), link(names.at(1), one), link(names.at(2), two));
    say`One ${() => add(made.line)}two three four five six.`;
    next(picture, made);
  });
  return made;
};

const addNumber = (picture, made) => {
  made.number = number(906, { unit: 'calls', size: 'l' });
  say`One ${() => picture.add(made.number)}two three four five six.`;
};

test('link: a line that stands does not move when something is added below it', () => {
  const { film, line, number } = pastTheNames(addNumber);
  const before = wayFrom(film, line, after(film, 0));
  for (const t of momentsBetween(after(film, 0), film.duration, 0.1))
    same(wayFrom(film, line, t), before, `at ${t.toFixed(1)}:`);

  const lowest = Math.max(...wayAt(film, line, film.duration).map(([, y]) => y));
  ok(placeAt(film, number, film.duration).y > lowest + 40, 'the number stands beyond the line');
  same(problemsOf(film), []);
});

test('link: what is added below makes room for a line whose side the author chose', () => {
  const { film, line, number } = pastTheNames(
    (picture, made) => {
      addNumber(picture, made);
      say`One ${() => picture.add(list(['one'], { label: 'steps', across: true }))}two three.`;
    },
    { from: 'bottom' },
  );
  const lowest = Math.max(...wayAt(film, line, film.duration).map(([, y]) => y));
  ok(placeAt(film, number, film.duration).y > lowest + 40, 'the line goes round the number');
});

test('link: a column gives a line at its side the same room', () => {
  let line;
  let last;
  const film = build(() => {
    const [a, middle, b] = ['a', 'middle', 'b'].map((name) => box(name));
    line = link(a, b);
    const picture = row(col(a, middle, b));
    show(picture, link(a, middle));
    say`One ${() => add(line)}two three four five six.`;
    last = [box('one'), box('two')];
    say`One ${() => picture.insert(1, last[0])}two three ${() => picture.add(last[1])}four five six.`;
  });
  const before = wayFrom(film, line, after(film, 0));
  same(wayFrom(film, line, film.duration), before);

  const xs = wayAt(film, line, film.duration).map(([x]) => x);
  const [one, two] = last.map((thing) => placeAt(film, thing, film.duration));
  ok(Math.min(...xs) > right(one) + 40, 'the line goes round the first box');
  ok(Math.max(...xs) < two.x - 40, 'the line goes round the last box');
  same(problemsOf(film), []);
});

test('link: a picture that grows to the edge of the frame keeps the room for a line round it', () => {
  let line;
  const film = build(() => {
    const [client, proxy, store] = [box('client', { size: 'l' }), box('proxy'), box('store')];
    line = link(client, store);
    const picture = col(row(client, proxy, store));
    show(picture, link(client, proxy));
    say`One ${() => add(line)}two three four five six.`;
    for (const label of ['first', 'second'])
      say`One ${() => picture.add(list(['one', 'two'], { label, across: true }))}two three four.`;
  });
  same(wayFrom(film, line, film.duration), wayFrom(film, line, after(film, 0)));
  same(problemsOf(film), []);
});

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

test('link: a line leaves on the side away from its target only where the author says so', () => {
  const sidesWith = (options) => {
    const { line } = pastTheNames((picture, made) => {
      picture.add(number(1, { unit: 'call', size: 'l' }));
      addNumber(picture, made);
    }, options);
    return new Set(line.plan.map(({ legs: [{ from }] }) => from));
  };
  same([...sidesWith({})], ['bottom']);
  same([...sidesWith({ from: 'left' })], ['left']);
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
