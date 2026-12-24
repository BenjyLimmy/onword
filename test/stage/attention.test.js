// focus, mark, visit, zoom, out() and back(): what is pointed at, and for how long.
import { test } from 'node:test';
import { box, cells, col, focus, link, list, number, row, say, show, zoom } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { cueAt, drawnFor, placeAt, propAt, textsAt, wordStart } from '../support/probe.js';

/** How far the colours of a thing have sunk towards the ground, from 0 to 1. */
const quietAt = (film, thing, t) => drawnFor(film, thing, t)[0]?.quiet;

const zoomAt = (film, t) => film.at(t, () => film.camera.read())[2];

test('out: a thing or a piece stays in its place, pale, through the lines that follow, also under a focus on it, until back()', () => {
  let items;
  let web;
  const film = build(() => {
    items = list(['a', 'b', 'c', 'd'], { across: true });
    web = box('web', { as: 'good' });
    show(col(items, web));
    say`one ${() => {
      items.at([1, 2]).out();
      web.out();
    }}two three four`;
    say`five ${() => focus(items.at(1), web)}six seven eight`;
    say`nine ${() => {
      items.at(1).back();
      web.reset();
    }}ten eleven twelve`;
  });
  const [goesOut, , comesBack] = film.cues.map((cue) => cue.t);
  const outAt = (thing, t) => propAt(film, thing, 'out', t);

  const underTheFocus = film.lines[1].start + 1.4;
  const { x } = placeAt(film, items.at(1), 0);
  for (const t of [goesOut + 0.5, underTheFocus, comesBack - 0.05]) {
    near(outAt(items.at(1), t), 1, 0, `out at ${t}`);
    ok(quietAt(film, web, t) >= 0.8, `quiet at ${t}`);
    near(placeAt(film, items.at(1), t).x, x);
  }

  for (const t of [comesBack + 0.6, film.duration]) {
    near(outAt(items.at(1), t), 0);
    near(outAt(items.at(2), t), 1);
    near(outAt(web, t), 0);
  }

  const halfWay = outAt(web, goesOut + 0.17);
  ok(halfWay > 0.2 && halfWay < 0.8, `half way ${halfWay}`);
  same(problemsOf(film), []);
});

test('out: what stands in a thing that is out is out with it, and has no fill', () => {
  let web;
  const film = build(() => {
    web = box('web', { as: 'good' });
    const cards = row(web, box('api'));
    show(cards);
    say`one ${() => cards.out()}two three four`;
  });

  near(propAt(film, web, 'out', film.duration), 1);
  const fills = drawnFor(film, web, film.duration).map((item) => item.fill);
  ok(fills.length > 0 && !fills.includes('green'), `filled ${JSON.stringify(fills)}`);
});

test('focus, mark: both end with their line; hold keeps a focus until the next show', () => {
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    show(row(a, b));
    say`One ${() => {
      focus(a);
      a.mark();
    }}two three.`;
    say`Four four four four ${() => focus(b, { hold: true })}five.`;
    say`Six ${() => show(b)}seven eight.`;
  });
  const [ofTheLine, held] = film.focuses;

  near(ofTheLine.until, film.lines[0].end, 0.001);
  near(film.marks[0].until, film.lines[0].end, 0.001);
  near(held.until, film.pictures[1].t, 0.001);
});

test('focus: what is changed or named while the rest is dim is not dim', () => {
  let client;
  let server;
  let cache;
  const film = build(() => {
    client = box('client');
    server = box('server');
    cache = box('cache');
    show(row(client, server, cache));
    say`one ${() => focus(client)}two three ${() => server.set({ sub: 'busy' })}four five six seven`;
  });
  const t = film.cues[1].t + 0.6;

  ok(quietAt(film, server, t) < 0.05, `the one that changes: ${quietAt(film, server, t)}`);
  ok(quietAt(film, client, t) < 0.05, `the one in focus: ${quietAt(film, client, t)}`);
  ok(quietAt(film, cache, t) > 0.4, `the third: ${quietAt(film, cache, t)}`);
});

test('focus: another thing of the same name stays quiet, also when the name is spoken', () => {
  const film = build(() => {
    const ofWeb = box('Service', { sub: 'web' });
    const ofOrders = box('Service', { sub: 'orders' });
    show(col(ofWeb, ofOrders));
    say`One ${() => focus(ofWeb)}two three. The Service of web stays bright here.`;
  });

  const texts = textsAt(film, wordStart(film, 0, 'stays'));
  const [web, orders] = ['web', 'orders'].map(
    (sub) => texts.find((item) => item.text === sub).quiet,
  );
  ok(orders > 0.5 && web < 0.1, `quiet: orders ${orders}, web ${web}`);
});

test('mark: a new one on the same part slides from the old one', () => {
  const film = build(() => {
    const heap = cells(4);
    show(heap);
    say`One ${() => heap.mark(1)}two three ${() => heap.mark(2)}four five.`;
  });
  const [first, second] = film.marks;

  ok(second.before === first, 'two marks, not one that slides');
  near(first.until, second.from, 0.001);
});

test('mark: two pieces marked in one function have a ring each, and the next one ends both', () => {
  const film = build(() => {
    const heap = cells(6);
    show(heap);
    say`One ${() => {
      heap.mark(1);
      heap.mark(4);
    }}two three ${() => heap.mark(6)}four five.`;
  });
  const [first, second, next] = film.marks;

  same(first.from, second.from);
  ok(second.before !== first, 'the second ring slides out of the first');
  near(first.until, next.from, 0.001);
  near(second.until, next.from, 0.001);
});

test('mark: a long way is not slid: it goes out here and comes there', () => {
  const film = build(() => {
    const heap = cells(9);
    show(heap);
    say`One ${() => heap.mark(1)}two three ${() => heap.mark(9)}four five.`;
  });

  ok(!film.marks[1].before, 'it slides');
});

test('visit: it goes from thing to thing until the next cue', () => {
  let heap;
  let count;
  const film = build(() => {
    heap = cells(5);
    count = number(0);
    show(row(heap, count));
    say`One ${() => {
      heap.visit(heap.kids, (_cell, i) => count.to(i));
      heap.at(1).as('good');
    }}two three four five six ${() => count.as('good')}seven.`;
  });

  same(film.marks.length, 5);
  const stepS = film.marks[1].from - film.marks[0].from;
  near(stepS * 5, wordStart(film, 0, 'seven') - wordStart(film, 0, 'two'), 0.001);
  near(heap.at(1).tracks.as.keys[0].t, cueAt(film, 0, 'seven'), 0.001);
  near(propAt(film, count, 'value', film.duration), 5);
});

test('zoom: it brings one thing close and goes back', () => {
  const film = build(() => {
    const a = box('a');
    show(row(a, box('b')));
    say`One ${() => zoom(a, 2)}two three four five. ${() => zoom()}Six seven eight nine ten.`;
  });

  const halfWay = zoomAt(film, cueAt(film, 0, 'two') + 0.6);
  ok(halfWay > 1.2 && halfWay < 1.8, `half way the scale is ${halfWay}`);
  near(zoomAt(film, wordStart(film, 0, 'Six') - 0.2), 2);
  same(zoomAt(film, film.duration), 1);
});

test('focus: a link that was swapped is the one that stands in its place', () => {
  const film = build(() => {
    const [a, b, c] = [box('a'), box('b'), box('c')];
    const line = link(a, b);
    show(row(a, b, c), line);
    say`One ${() => line.swap(b, c)}two three four. ${() => focus(line)}Five six seven eight.`;
  });
  same(problemsOf(film), []);
});
