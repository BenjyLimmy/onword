// How the items of a list move: in which order, how fast, and what they pass over.
import { test } from 'node:test';
import { box, col, link, list, number, row, say, show } from 'onword';
import { mustPass } from '../../../src/parts/shared/order.js';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { FILLER, marksOn } from '../../support/lists.js';
import { distance } from '../../support/movement.js';
import { overlap } from '../../support/places.js';
import {
  bottom,
  cueAt,
  middleY,
  momentsBetween,
  placeAt,
  propAt,
  textsAt,
  wordsAt,
} from '../../support/probe.js';

const STEP_S = 1 / 30;

const textsOf = (items) => items.kids.map((item) => item.text);

test('list: an item that moves to another list is the same item: it travels, seen all the way', () => {
  let queue;
  let done;
  let job;
  const film = build(() => {
    queue = list(['job 1', 'job 2', 'job 3'], { across: true });
    done = list([], { label: 'done' });
    show(col(queue, done));
    say`Now ${() => {
      job = queue.shift();
      done.push(job);
    }}the first job leaves the queue and is done.`;
  });

  const start = cueAt(film, 0, 'the');
  const [from, to] = [start, start + 1.4].map((t) => placeAt(film, job, t).y);
  ok(to > from + 100, `from ${from} to ${to}`);
  for (const t of momentsBetween(start, start + 1.4, 0.05))
    near(placeAt(film, job, t).here, 1, 0.001, `at ${t.toFixed(2)}:`);
  same([queue.kids.length, done.kids.length], [2, 1]);
  same(problemsOf(film), []);
});

test('list: items that change their list go straight out, over and in: they cover no words, and look the same', () => {
  const MARGIN_PX = 75; // so much of a cell is free before its word
  const WORD_HIGH_PX = 44;

  let moving;
  let standing;
  const film = build(() => {
    const [one, two, three] = [4, 2, 2].map((count) =>
      list(Array(count).fill('request'), { capacity: 4 }),
    );
    show(row(...[one, two, three].map((items, i) => col(items, { label: `a pod ${i}` }))));
    moving = [...one.kids];
    standing = [...two.kids, ...three.kids];
    say`One ${() => {
      for (const receiver of [two, three, two, three]) receiver.push(one.shift());
    }}two three four five six seven.`;
  });

  for (const t of momentsBetween(0.4, film.duration, STEP_S))
    for (const item of moving) {
      const place = placeAt(film, item, t);
      same(place.here, 1, 'it fades');
      for (const other of standing) {
        const cell = placeAt(film, other, t);
        const word = { ...cell, y: middleY(cell) - WORD_HIGH_PX / 2, h: WORD_HIGH_PX };
        const { across, down } = overlap(place, word);
        ok(across < MARGIN_PX || down < 6, `over a word at ${t.toFixed(2)}`);
      }
    }
});

test('list: items that change their list keep one pace: none shoots over the gap', () => {
  const MOST_PX_PER_S = 2200;

  let job;
  const film = build(() => {
    const queue = list(['job 1', 'job 2', 'job 3'], { across: true, capacity: 5, label: 'queue' });
    const done = list([], { label: 'done' });
    show(col(queue, done));
    [job] = queue.kids;
    say`One ${() => done.push(queue.shift())}two three four five six.`;
  });

  let last = placeAt(film, job, 0);
  for (const t of momentsBetween(0, film.duration, STEP_S).slice(1)) {
    const now = placeAt(film, job, t);
    const pace = distance(now, last) / STEP_S;
    ok(pace < MOST_PX_PER_S, `${Math.round(pace)} px/s at ${t.toFixed(2)}`);
    last = now;
  }
});

test('list: a word that came over a link goes on into its cell, in its colour, and is never there twice', () => {
  let items;
  const film = build(() => {
    const phone = box('phone');
    items = list([], { across: true, capacity: 4 });
    const line = link(phone, items);
    show(row(phone, items), line);
    say`one ${() => {
      line.send('A', { as: 'good' });
      items.push('A');
    }}two three four five six seven eight`;
  });
  same(items.at(1).tracks.as.target(), 'green');

  const lettersAt = (t) =>
    textsAt(film, t)
      .filter((item) => item.text === 'A')
      .map(({ x0, y0, alpha }) => ({ x: x0, y: y0, alpha }))
      .sort((one, other) => other.alpha - one.alpha);
  let last = null;
  for (const t of momentsBetween(film.cues[0].t + 0.25, film.duration + 0.01, STEP_S)) {
    const [letter, second] = lettersAt(t);
    ok(letter, `gone at ${t}`);
    const isTwice = second?.alpha > 0.3 && distance(letter, second) > 12;
    ok(!isTwice, `two of them at ${t}`);
    if (last) {
      const step = distance(letter, last);
      ok(step < 60, `jumps ${Math.round(step)} px at ${t}`);
    }
    last = letter;
  }
});

test('list: who leaves goes first, then the others close up; what stands before the gap never moves', () => {
  let items;
  const film = build(() => {
    items = list(['a', 'b', 'c', 'd']);
    show(items);
    say`Now ${() => items.to(['a', 'c', 'd'])}the second one is gone ${FILLER}.`;
  });

  const start = cueAt(film, 0, 'the');
  // measured from a: the list as a whole gets smaller and stays in the middle
  const gapAt = (t) => placeAt(film, items.at('c'), t).y - placeAt(film, items.at('a'), t).y;
  near(gapAt(start + 0.18), gapAt(start), 0.5, 'c moved before b left:');
  ok(gapAt(start + 1.1) < gapAt(start) - 50, 'c did not close up');
  ok(!wordsAt(film, start + 0.5).includes('b'), 'b is still there');
});

test('list: a sort fills the places from the first on, each pass over what stands in the way, in time for the words', () => {
  let items;
  const film = build(() => {
    items = list(['mia', 'cho', 'gus', 'ivy', 'ada', 'fay', 'ben', 'eli', 'dev']);
    show(items);
    say`Now ${() => items.sort()}they sort themselves ${FILLER}.`;
  });
  same(textsOf(items), ['ada', 'ben', 'cho', 'dev', 'eli', 'fay', 'gus', 'ivy', 'mia']);

  const start = cueAt(film, 0, 'they');
  const secondsToArrive = items.kids.map((item) => {
    const end = placeAt(film, item, film.duration).y;
    const isOnItsWay = (late) => Math.abs(placeAt(film, item, start + late).y - end) > 2;
    return momentsBetween(0, 5, 0.02).findLast(isOnItsWay) ?? 0;
  });
  const last = secondsToArrive.pop();
  const inOrder = secondsToArrive.toSorted((one, other) => one - other);
  same(secondsToArrive, inOrder, 'the order in which they arrive:');
  ok(last < 4, `it takes ${last} s`);
});

test('list: a sort lets as few items as possible pass over the others', () => {
  same(mustPass(['a', 'b', 'c', 'd'], ['d', 'a', 'b', 'c']), ['d']);
  same(mustPass([1, 2, 3], [1, 2, 3]), []);
});

test('list: a swap is seen before it happens: both are picked up, cross, are put down', () => {
  let five;
  let two;
  let eight;
  const film = build(() => {
    const items = list([5, 2, 8], { across: true });
    show(items);
    [five, two, eight] = items.kids;
    say`Now ${() => items.swap(1, 2)}five and two change places ${FILLER}.`;
  });

  const start = cueAt(film, 0, 'five');
  const leftOf = (item, late) => placeAt(film, item, start + late).x;
  const liftOf = (item, late) => propAt(film, item, 'lift', start + late);
  near(leftOf(five, 0.4), leftOf(five, 0), 0.5, 'it goes before it is picked up:');
  ok(liftOf(five, 0.3) > 0.9 && liftOf(two, 0.3) > 0.9, 'not picked up');
  near(leftOf(five, 1.7), leftOf(two, 0), 0.5);
  near(leftOf(two, 1.7), leftOf(five, 0), 0.5);
  near(liftOf(five, 1.8), 0, 0.01);
  near(leftOf(eight, 0.9), leftOf(eight, 0), 0.5, 'the third one moves:');
});

test('list: a split changes nothing in the frame of the cut; then the pages part, and links hold on', () => {
  let first;
  let others;
  const film = build(() => {
    first = list(['a', 'b', 'c', 'd', 'e', 'f']);
    show(row(first, box('x')));
    say`Now ${() => {
      others = first.split(2, 4);
    }}it is cut in three ${FILLER}.`;
  });
  same(
    [first, ...others].map((page) => textsOf(page).join('')),
    ['ab', 'cd', 'ef'],
  );

  const cut = cueAt(film, 0, 'it');
  const lettersAt = (t) => textsAt(film, t).filter((item) => /^[a-f]$/.test(item.text));
  const after = lettersAt(cut + 0.001);
  for (const { text, x0, y0 } of lettersAt(cut - 0.001)) {
    const now = after.find((item) => item.text === text);
    near(now.x0, x0, 1.5, text);
    near(now.y0, y0, 1.5, text);
  }

  const [upper, lower] = [first, others[0]].map((page) => placeAt(film, page, cut + 1));
  const gap = lower.y - bottom(upper);
  ok(gap > 10, `no gap: ${gap}`);
  near(lower.w, upper.w, 1, 'the width of the pages:');
  same(problemsOf(film), []);
});

test('list: a walk marks one after the other and tells which; it is over before the next cue', () => {
  let items;
  let count;
  const film = build(() => {
    items = list(['a', 'b', 'c', 'd', 'e']);
    count = number(0);
    show(row(items, count));
    say`Now ${() => items.walk(2, 5, (i) => count.to(i))}we look at one after the other ${FILLER}. ${() => items.at('a').mark()}And then again.`;
  });

  const marks = marksOn(film, items).slice(0, 4);
  same(
    marks.map((mark) => mark.target.text),
    ['b', 'c', 'd', 'e'],
  );
  for (const [i, mark] of marks.slice(1).entries())
    ok(mark.from > marks[i].from + 0.1, 'not one after the other');
  near(propAt(film, count, 'value', marks[1].until - 0.01), 3, 0.05, 'the number and the mark:');
  ok(marks[3].until <= film.cues.at(-1).t + 0.6, 'too long');
});

test('list: what counts along in a walk changes when the ring is there, not when it sets out', () => {
  for (const words of ['we look at one after the other', FILLER]) {
    let items;
    let count;
    const film = build(() => {
      items = list(['a', 'b', 'c', 'd', 'e']);
      count = number(0);
      show(row(items, count));
      say`Now ${() => items.walk(1, 5, (i) => count.to(i))}${words}. And then again.`;
    });

    const marks = marksOn(film, items);
    const travelS = Math.min(0.42, 0.55 * (marks[1].from - marks[0].from));
    const countAt = (t) => propAt(film, count, 'value', t);
    for (const [i, mark] of marks.entries()) {
      if (i > 0)
        near(
          countAt(mark.from + 0.9 * travelS),
          i,
          0.02,
          `${words.length}: before the ring is at ${i + 1}`,
        );
      near(countAt(mark.until - 0.02), i + 1, 0.05, 'and before it goes on');
    }
  }
});
