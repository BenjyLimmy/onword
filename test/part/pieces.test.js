// Pieces of a part by number, by name and by range.
import { test } from 'node:test';
import { add, box, cells, col, focus, link, list, remove, row, say, show } from 'onword';
import { part } from '../../src/part/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { middleX, placeAt, propAt, right, textsAt, wordStart } from '../support/probe.js';

const LINK_GAP_PX = 12; // from a thing to the line that ends at it

/** Which cells are filled, as 1 and 0. */
const filledAt = (film, heap, t) =>
  heap.kids.map((cell) => Math.round(propAt(film, cell, 'on', t)));

test("pieces: at(-1) and at('last') are the last piece, at([-2, -1]) the last two", () => {
  let items;
  let heap;
  build(() => {
    items = list(['a', 'b', 'c'], { across: true });
    heap = cells(5);
    show(col(items, heap));
  });

  same(
    [-1, 'last', -3, [-2, -1]].map((key) => items.at(key).text),
    ['c', 'c', 'a', 'b c'],
  );
  ok(heap.at(-1) === heap.at(5), 'the last of the cells is not the fifth');
});

test('pieces: a place that a part does not have is named', () => {
  const film = build(() => {
    const items = list(['a', 'b']);
    show(items);
    items.at(-3);
  });

  ok(film.problems[0]?.what.includes('has no piece -3'), JSON.stringify(film.problems));
});

test('pieces: a piece works wherever a part works', () => {
  let heap;
  let line;
  const film = build(() => {
    heap = cells(4);
    const page = box('page');
    line = link(heap.at(4), page);
    show(row(heap, page));
    say`One ${() => {
      line.send('x');
      heap.at(2).mark();
      focus(heap.at(4), page);
    }}two three four five six. ${() => add(box('c'))}Seven eight nine.`;
  });
  same(problemsOf(film), []);

  film.frame(3);
  const [[lineStart]] = line.s.stops;
  const lastCell = placeAt(film, heap.at(4), 3);
  near(lineStart * film.scales[0].k, right(lastCell) + LINK_GAP_PX * lastCell.k, 0.1);
});

test('pieces: one that is made hidden appears in its part when added, and can leave and come back', () => {
  const dot = part('dot', {
    args: ['x'],
    props: { x: 'number' },
    rect: (_pen, { x }, line) => ({ x: x * line.w - 10, y: line.h / 2 - 10, w: 20, h: 20 }),
    draw(pen) {
      pen.circle(10, 10, 10, { fill: 'ink' });
    },
  });
  const line = part('line', {
    size: () => ({ w: 600, h: 100, max: [1600, 100] }),
    draw(pen, { w }) {
      pen.line(0, 50, w, 50);
    },
    clip: (_pen, { w, h }) => ({ x: 0, y: 0, w, h }),
    verbs: {
      dot(x) {
        return this.kid(dot(x), { hidden: true });
      },
    },
  });

  let whole;
  let hidden;
  let shown;
  const film = build(() => {
    whole = line();
    hidden = whole.dot(0.5);
    shown = whole.dot(() => 0.25);
    show(whole, shown);
    say`One ${() => add(hidden)}two three four. ${() => hidden.set({ x: 1 })}Five six seven. ${() => remove(hidden)}Eight nine ten. ${() => add(hidden)}Eleven twelve.`;
  });
  const added = 1.9;
  const removed = wordStart(film, 0, 'ten');
  const hiddenAt = (t) => placeAt(film, hidden, t);

  near(placeAt(film, shown, 0).here, 1);
  near(hiddenAt(0).here, 0);
  near(hiddenAt(added).here, 1);
  near(hiddenAt(removed).here, 0, 0.01);
  near(hiddenAt(film.duration).here, 1);

  const place = placeAt(film, whole, added);
  near(middleX(hiddenAt(added)), middleX(place), 0.01, 'at half of the line:');
  near(middleX(hiddenAt(film.duration)), right(place), 0.01, 'at its end:');
  same(problemsOf(film), []);
});

test('mark: a thing without pieces takes its own words', () => {
  let theServer;
  const film = build(() => {
    theServer = box('the server');
    show(theServer);
    say`one ${() => theServer.mark('server')}two`;
  });
  same(
    film.problems.map((problem) => problem.what),
    [],
  );

  const { target } = film.marks[0];
  ok(target.whole === theServer && target !== theServer, 'it does not mark words in the box');
  const [marked, [words]] = [placeAt(film, target, 1), textsAt(film, 1)];
  ok(marked.w < words.x1 - words.x0, 'it is as wide as all words');
  ok(
    right(marked) > words.x1 - 3 && right(marked) < words.x1 + words.size / 3,
    'it does not end with the last word, with room for a ring',
  );
});

test('range: what each of its pieces can do, a range can do too', () => {
  let heap;
  const film = build(() => {
    heap = cells(9);
    show(heap);
    say`One ${() => heap.at([2, 5]).fill()}two ${() => heap.at([3, 4]).empty().as('bad')}three.`;
  });

  same(problemsOf(film), []);
  same(filledAt(film, heap, film.duration - 0.05), [1, 1, 0, 0, 1, 1, 1, 1, 1]);
});

test('range: of places that were emptied, some are filled at one word', () => {
  let heap;
  const film = build(() => {
    heap = cells(9);
    heap.empty();
    show(heap);
    say`One ${() => heap.at([2, 5]).fill()}two three four.`;
  });
  same(filledAt(film, heap, film.duration - 0.05), [0, 1, 1, 1, 1, 0, 0, 0, 0]);

  const halfWay = film.cues[0].t + 0.2;
  const [first, last] = [2, 5].map((i) => propAt(film, heap.at(i), 'on', halfWay));
  near(first, last, 0.01, 'they do not go together:');
});

test('pieces: one that is asked for after the build is no part of the next film', () => {
  let web;
  const film = build(() => {
    web = box('web', { icon: 'server' });
    show(web);
    say`One two three.`;
  });
  film.at(1, () => web.at('icon'));
  const next = build(() => {
    show(box('shop'));
    say`One two three.`;
  });
  same(problemsOf(next), []);
});
