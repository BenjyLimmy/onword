// The ring that mark() draws: how far it stands off, what it lies over, and how it moves.
import { test } from 'node:test';
import { all, box, cells, col, list, number, row, say, show, text } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { drawnFor, momentsBetween, placeAt, right, ringAt, textsAt } from '../support/probe.js';

const HALF_STROKE_PX = 2.5;
/** Seconds after its word at which a ring is drawn all round. */
const DRAWN_S = 0.8;
/** The least room between a ring and the ends of the letters in it, as a share of their size. */
const LEAST_GAP = 0.3;
/** From what is ringed to the ring. */
const RING_PX = 7;
/** Where letters lie round the middle of their line, as a share of their size. */
const [ABOVE, BELOW] = [0.36, 0.56];

const itemsAt = (film, t) => inspect(film.frame(t)).filter((item) => item.alpha > 0.5);

const isFrameOf = (colour) => (item) =>
  item.kind === 'rect' && !item.fill && item.stroke === colour;

const isRing = isFrameOf('ink');
const isRim = isFrameOf('ground');

/** The first ring of a film once it is drawn, with the texts that are on the screen then. */
const ringOf = (film) => {
  const t = film.marks[0].from + DRAWN_S;
  return { t, ring: ringAt(film, t), texts: textsAt(film, t) };
};

/** The room between a ring and the letters in it, left and right, as a share of their size. */
const sideGaps = (ring, { x0, x1, size }) =>
  [x0 - ring.x0, ring.x1 - x1].map((px) => (px - HALF_STROKE_PX) / size);

test('mark: a ring keeps a third of their size from the ends of the letters, in a box, on the ground and at the edge of a column', () => {
  const orders = () => {
    const thing = box('orders', { sub: 'running' });
    return { thing, marked: thing.at('orders'), word: 'orders' };
  };
  const onTheGround = () => {
    const thing = text('state file');
    return { thing, marked: thing, word: 'state file' };
  };
  const column = () => {
    const thing = col(text('3 nodes'), text('3'));
    return { thing, marked: thing, word: '3 nodes' };
  };

  for (const make of [onTheGround, orders, column]) {
    let word;
    const film = build(() => {
      const made = make();
      word = made.word;
      show(row(made.thing, box('b')));
      say`One ${() => made.marked.mark()}two three four five.`;
    });

    same(problemsOf(film), []);
    const { ring, texts } = ringOf(film);
    const letters = texts.find((item) => item.text === word);
    for (const gap of sideGaps(ring, letters))
      ok(gap > LEAST_GAP, `${word}: the ring is ${gap.toFixed(2)} of their size from the letters`);
  }
});

test('mark: the ring round a number stays clear of the last letter of its unit', () => {
  for (const [value, unit] of [
    [3, 'look, one after the other|looks, one after the other'],
    [12, 'ms'],
    [58, ''],
  ]) {
    const film = build(() => {
      const count = number(value, { unit });
      show(col(box('b'), count));
      say`One ${() => count.mark()}two three four five.`;
    });

    same(problemsOf(film), []);
    const { ring, texts } = ringOf(film);
    const numberAndUnit = texts.filter((item) => item.text !== 'b');
    const last = numberAndUnit.toSorted((a, b) => b.x1 - a.x1)[0];
    const letters = { ...last, x0: Math.min(...numberAndUnit.map((item) => item.x0)) };
    for (const gap of sideGaps(ring, letters))
      ok(gap > LEAST_GAP, `${value} ${unit}: the ring is ${gap.toFixed(2)} of their size away`);
  }
});

test('mark: some words of a text are ringed, not all of it', () => {
  const long =
    'the search looks at 58 in the middle of the list and goes on from there with one half of it';
  for (const [word, whole, size] of [
    ['58', 'is it 58 or 72', 'm'],
    ['58', 'is it 58 or 72', 'l'],
    ['58', long, 'm'],
    ['72', 'is it 58 or 72', 'm'],
  ]) {
    const film = build(() => {
      const question = text(whole, { size });
      show(row(question, box('b')));
      say`One ${() => question.mark(word)}two three four five.`;
    });

    same(problemsOf(film), []);
    const { ring, texts } = ringOf(film);
    const line = texts.find((item) => item.text.split(' ').includes(word));
    const letterPx = (line.x1 - line.x0) / line.text.length;
    const first = line.text.indexOf(word);
    near(ring.x0, line.x0 + first * letterPx, 3 * letterPx, `${size} "${word}" begins`);
    near(ring.x1, line.x0 + (first + word.length) * letterPx, 3 * letterPx, 'and ends');

    const slack = 0.3 * line.size;
    ok(
      ring.y0 < line.y0 + slack && ring.y1 > line.y1 - slack && ring.y1 - ring.y0 < 1.6 * line.size,
      `the ring from ${ring.y0} to ${ring.y1} is not round a line from ${line.y0} to ${line.y1}`,
    );
  }
});

test('mark: a text is ringed by its own words; words that are not in it are named', () => {
  let question;
  const film = build(() => {
    question = text('is it 58');
    show(row(question, box('b')));
    say`One ${() => question.mark('is it 58')}two three ${() => question.mark('59')}four five.`;
  });

  ok(film.marks[0].target === question, 'not the text');
  ok(film.problems.length === 1 && /59/.test(film.problems[0].what), JSON.stringify(film.problems));
});

test('mark: a ring between a title and its box touches neither', () => {
  let orders;
  const film = build(() => {
    orders = box('orders', { sub: 'charts to prod' });
    show(row(orders, { label: 'pod' }));
    say`One ${() => orders.mark()}two three four.`;
  });

  const { t, ring, texts } = ringOf(film);
  const title = texts.find((item) => item.text === 'pod');
  const outerEdge = ring.y0 - HALF_STROKE_PX;
  ok(outerEdge > title.y1 + 3, `${(outerEdge - title.y1).toFixed(1)} px under the title`);
  ok(placeAt(film, orders, t).y - outerEdge > 3, 'it touches the box');
});

test('mark: a ring round a piece of a line stays out of the next word', () => {
  const words = 'charts to prod';
  const film = build(() => {
    const orders = box('orders', { sub: words });
    show(orders);
    say`One ${() => orders.mark('charts')}two three four.`;
  });

  const { ring, texts } = ringOf(film);
  const line = texts.find((item) => item.text === words);
  const nextWord = line.x0 + ((line.x1 - line.x0) * 'charts '.length) / words.length;
  const end = ring.x1 + HALF_STROKE_PX;
  ok(end < nextWord, `it runs ${(end - nextWord).toFixed(1)} px into the next word`);
  ok(sideGaps(ring, line)[0] > LEAST_GAP, 'too near on the free side');
});

test('mark: a ring round a list takes its label in', () => {
  const film = build(() => {
    const items = list(['a', 'b'], { label: 'web prints' });
    show(items);
    say`One ${() => items.mark()}two three four.`;
  });

  const { ring, texts } = ringOf(film);
  const label = texts.find((item) => item.text === 'web prints');
  ok(
    ring.y0 < label.y0 && ring.x0 < label.x0 - 5 && ring.x1 > label.x1 + 5,
    `the label is at ${label.x0}, ${label.y0}, the ring from ${ring.x0}, ${ring.y0} to ${ring.x1}`,
  );
});

test('mark: the ring round one line of a box stays clear of the other line', () => {
  const name = 'web-1 paging';
  const expectClearOf = (film, web, words, t) => {
    const { target } = film.marks.find((mark) => t > mark.from && t < mark.until);
    const { y, h, k } = film.at(t, () => film.ringed(target));
    const ring = { top: y - RING_PX * k, bottom: y + h * k + RING_PX * k };
    const line = drawnFor(film, web, t).find((item) => item.kind === 'text' && item.text === words);
    const lineMiddle = (line.y0 + line.y1) / 2;
    const letters = { top: lineMiddle - ABOVE * line.size, bottom: lineMiddle + BELOW * line.size };
    ok(
      ring.bottom + 3 < letters.top || ring.top - 3 > letters.bottom,
      `the ring from ${ring.top} to ${ring.bottom} cuts "${words}", whose letters lie from ${letters.top} to ${letters.bottom}`,
    );
  };

  for (const options of [
    { size: 's' },
    { size: 'm' },
    { size: 's', icon: 'cube' },
    { size: 'l', icon: 'cube' },
  ])
    for (const sub of ['Running', 'logging pages']) {
      let web;
      const film = build(() => {
        web = box(name, { sub: 'Running', ...options });
        web.set({ sub });
        show(web);
        say`One ${() => web.mark(sub)}two three four. ${() => web.mark('web-1')}Five six seven eight.`;
      });

      expectClearOf(film, web, name, film.cues[0].t + 0.9);
      expectClearOf(film, web, sub, film.cues[1].t + 0.9);
      same(problemsOf(film), []);
    }
});

test('mark: on a filled box the ring has the colour of the words', () => {
  const film = build(() => {
    const web = box('web', { sub: 'ok', as: 'bad' });
    show(web);
    say`One ${() => web.mark('ok')}two three four.`;
  });

  same(ringOf(film).ring?.stroke, 'red.on');
});

test('mark: a ring that is not on a filled box is dark, with a rim of the ground', () => {
  const film = build(() => {
    const heap = cells(4, { as: 'bad' });
    show(heap);
    say`One ${() => heap.at(2).mark()}two three four.`;
  });

  const { t, ring } = ringOf(film);
  same(ring?.stroke, 'ink');
  ok(itemsAt(film, t).some(isRim), 'there is no rim');
});

test('mark: the ring goes from one place to the next without going out, and the last one stays to the end', () => {
  const film = build(() => {
    const items = list(['a', 'b', 'c'], { across: true });
    show(items);
    say`one ${() => items.at(1).mark()}two three ${() => items.at(2).mark()}four five ${() => items.at(3).mark()}six seven`;
  });

  same(film.marks.length, 3);
  ok(film.marks.at(-1).until === Infinity, `it ends at ${film.marks.at(-1).until}`);
  for (const t of momentsBetween(film.cues[0].t + 0.6, film.duration, 1 / 30))
    ok(ringAt(film, t)?.alpha > 0.9, `out at ${t}`);
});

test('mark: a ring and the count written beside it arrive together', () => {
  let count;
  const film = build(() => {
    const items = list(['a', 'b', 'c'], { across: true });
    count = number(0);
    show(col(items, count));
    say`one ${() => items.at(1).mark()}two three four`;
    say`five ${() => {
      items.at(3).mark();
      count.to(3);
    }}six seven eight nine ten`;
  });

  const ring = film.marks.at(-1);
  const counting = count.tracks.value.keys.at(-1);
  near(ring.from + ring.d, counting.t + counting.d, 0.15);
});

test('mark: the light rim of a ring lies outside, never over what the ring goes round', () => {
  const film = build(() => {
    const web = box('web');
    show(web);
    say`One ${() => web.mark()}two three four five six.`;
  });

  const { t, ring } = ringOf(film);
  const rim = itemsAt(film, t).find(isRim);
  const [outer, inner] = [rim.x0 - rim.width / 2, rim.x0 + rim.width / 2];
  ok(
    outer < ring.x0 - HALF_STROKE_PX && inner <= ring.x0,
    `the rim goes from ${outer} to ${inner}, the ring is at ${ring.x0}`,
  );
});

test('mark: a sign on the corner of a box lies over the ring', () => {
  const film = build(() => {
    const web = box('web', { state: 'no' });
    show(web);
    say`One ${() => web.mark()}two three four five six.`;
  });

  const items = itemsAt(film, ringOf(film).t);
  const [ring, sign] = [isRing, ({ kind }) => kind === 'circle'].map((is) =>
    items.findLastIndex(is),
  );
  ok(sign > ring, 'the ring is drawn over the sign');
});

test('mark: a ring under a title keeps clear of the letters, also when the thing stands elsewhere later on', () => {
  const film = build(() => {
    const controller = box('controller', { size: 's' });
    const other = box('z');
    show(row(col(controller, { label: 'gypsy page' }), other));
    say`One ${() => controller.mark()}two three four five six.`;
    say`Then ${() => show(row(other, controller))}one two three four.`;
  });

  const { ring, texts } = ringOf(film);
  const title = texts.find((item) => item.text === 'gypsy page');
  const outerEdge = ring.y0 - HALF_STROKE_PX;
  ok(outerEdge > title.y1 - 1, `the title ends at ${title.y1}, the ring begins at ${outerEdge}`);
});

test('mark: round a row of cards a ring leaves room beside them', () => {
  let cards;
  const film = build(() => {
    cards = row(box('a'), box('b'));
    show(cards);
    say`One ${() => cards.mark()}two three four five six.`;
  });

  const { t, ring } = ringOf(film);
  const place = placeAt(film, cards, t);
  const gaps = [place.x - ring.x0, ring.x1 - right(place)];
  ok(Math.min(...gaps) >= 10, `it lies ${gaps} px out`);
});

test('mark: two rings side by side do not touch', () => {
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    show(row(a, b, { gap: 'near' }));
    say`One ${() => all(a, b).mark()}two three four five six.`;
  });

  const [first, second] = itemsAt(film, ringOf(film).t)
    .filter(isRing)
    .sort((a, b) => a.x0 - b.x0);
  ok(second.x0 - first.x1 > 5, `they are ${second.x0 - first.x1} px apart`);
});

test('mark: the rings of two things that touch stand beside each other', () => {
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    show(row(a, b, { gap: 'none' }));
    say`One ${() => all(a, b).mark()}two three four five six.`;
  });
  const [left, right] = inspect(film.frame(2)).filter(
    (item) => item.kind === 'rect' && item.stroke && !item.fill && item.width === 5,
  );
  ok(right.x0 - left.x1 > 6, `the lines are ${right.x0 - left.x1} px apart`);
});
