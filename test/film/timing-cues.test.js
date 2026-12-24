// When a change begins and ends, measured from its word.
import { test } from 'node:test';
import { add, box, cells, col, link, number, row, say, show, value } from 'onword';
import { LAST } from '../../src/time/index.js';
import { near, ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import {
  cueAt,
  journeyOf,
  momentsBetween,
  placeAt,
  propAt,
  sentOn,
  wordStart,
} from '../support/probe.js';
import { expectText } from '../support/problems.js';
import { arrivedAt, colouredAt } from '../support/tracks.js';

/** When a cell sets out to be filled for the last time. */
const filledAt = (cell) => cell.tracks.on.keys.at(-1).t;

/** Seconds from the start of a word of the first line until a thing is half to be seen. */
const secondsUntilSeen = (film, thing, word) => {
  const seen = momentsBetween(0, film.duration).find((t) => placeAt(film, thing, t).here >= 0.5);
  return seen - wordStart(film, 0, word);
};

/** Words of half a second, so that a change ends a little before the next cue. */
const slowWords = (_who, line) => {
  const words = line.split(' ').map((_, i) => [i * 0.55, i * 0.55 + 0.4]);
  return { words, duration: words.length * 0.55 };
};

test('time: what is shown before the first line is there on frame 0', () => {
  let a;
  const film = build(() => {
    a = box('a');
    show(a);
    say`One two three.`;
  });

  near(placeAt(film, a, 0).here, 1);
  ok(film.lines[0].start >= 0.4, 'the voice does not wait for the picture');
});

test('time: a change begins just before its word', () => {
  let cell;
  const film = build(() => {
    const heap = cells(3);
    cell = heap.at(2);
    show(heap);
    say`One two ${() => cell.empty()}three four.`;
  });
  const cue = cueAt(film, 0, 'three');

  near(propAt(film, cell, 'on', cue - 0.01), 1);
  near(propAt(film, cell, 'on', cue + LAST.state), 0);
});

test('time: changes in one cue start together, a group with a small stagger', () => {
  let heap;
  let b;
  const film = build(() => {
    heap = cells(3);
    b = box('b');
    heap.empty();
    show(row(heap, b));
    say`One ${() => {
      heap.fill();
      b.as('good');
    }}two three four five.`;
  });
  const cue = cueAt(film, 0, 'two');
  const [first, second] = heap.kids.map(filledAt);

  near(first, cue);
  near(second - first, 0.08, 0.001);
  near(colouredAt(b), cue);
});

test('time: what is written after a journey starts when it arrives', () => {
  let b;
  let line;
  const film = build(() => {
    const a = box('a');
    b = box('b');
    line = link(a, b);
    show(row(a, b));
    say`One ${() => {
      line.send('hey');
      b.as('good');
    }}two three four five six seven eight.`;
  });
  const [from, to] = journeyOf(sentOn(line));
  const seconds = to - from;

  near(colouredAt(b), to, 0.001);
  ok(seconds >= 0.6 && seconds <= 1.4, `a message takes ${seconds} s`);
  near(from, cueAt(film, 0, 'two'), 0.001, 'it leaves with the line;');
});

test('time: a change to a thing still arriving waits for it', () => {
  let a;
  let b;
  const film = build(() => {
    a = box('a');
    b = box('b');
    show(a);
    say`One ${() => {
      add(b);
      b.as('good');
      a.as('bad');
    }}two three four five.`;
  });
  const waits = colouredAt(b) - arrivedAt(b);

  ok(waits > -0.001 && waits < 0.2, `it waits ${waits} s`);
  near(colouredAt(a), cueAt(film, 0, 'two'), 0.001);
});

test('time: a second change starts from the value on screen', () => {
  let count;
  const film = build(() => {
    count = number(0);
    show(count);
    say`One ${() => count.to(100)}two ${() => count.to(20)}three four five six.`;
  });
  let before = 0;
  for (const t of momentsBetween(0, film.duration)) {
    const now = propAt(film, count, 'value', t);
    ok(Math.abs(now - before) < 12, `a jump of ${now - before} at ${t}`);
    before = now;
  }

  near(before, 20);
  ok(propAt(film, count, 'value', cueAt(film, 0, 'three')) > 1, 'it had not left 0');
});

test('time: a change whose word falls into a move of the picture waits for it, up to a second', () => {
  let a;
  const filmWith = (speak) =>
    build(() => {
      a = box('a');
      const both = () => show(row(a, box('b')));
      show(a);
      speak(both);
    });
  const twoWordsLater = filmWith((both) => {
    say`${() => a.as('bad')}One ${both}two three ${() => a.as('good')}four five six.`;
  });
  ok(colouredAt(a, 1) >= twoWordsLater.pictures[1].t + 1, 'it does not wait for the picture');
  same(twoWordsLater.problems, []);

  const oneWordLater = filmWith((both) => {
    say`${() => a.as('bad')}One ${both}two ${() => a.as('good')}three four five six.`;
  });
  const [, move] = oneWordLater.pictures;
  ok(colouredAt(a, 1) >= move.t + move.d, 'it begins while the picture still moves');
  same(oneWordLater.problems, []);
});

test('time: a change that would have to wait longer is named, with the move before it', () => {
  const film = build(() => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
    show(a);
    say`${() => a.as('bad')}One ${() => {
      show(row(a, b));
      show(row(a, b, c));
    }}two ${() => a.as('good')}three four five six.`;
  });

  expectText(
    film.problems[0]?.what,
    /the change at "three" begins [\d.]+ s before the new picture is over \(at "two" on line \d+\)/,
  );
});

test('time: a count lasts until the next cue, or the end of the sentence and a little into the silence, 0.6 to 2.4 s', () => {
  let count;
  const film = build(() => {
    count = number(0);
    const b = box('b');
    show(row(count, b));
    say`One ${() => count.to(9)}two three four ${() => b.as('good')}five six.`;
    say`${() => count.to(5)}Seven eight nine. And this is another sentence.`;
    say`Short ${() => count.to(1)}and ${() => b.as('bad')}end.`;
    say`${() => count.to(100)}This one is a very long sentence that goes on and on and on for sure.`;
  });
  const [toNextCue, toSentenceEnd, shortest, longest] = count.tracks.value.keys;

  near(toNextCue.t + toNextCue.d, cueAt(film, 0, 'five'), 0.001);
  near(toSentenceEnd.d, 1.4, 0.001);
  ok(toSentenceEnd.t + toSentenceEnd.d < film.lines[1].words[3].start, 'into the next one');
  near(shortest.d, 0.6, 0.001);
  near(longest.d, 2.4, 0.001);
});

test('time: many cells are filled one by one for as long as the words about them last', () => {
  let heap;
  const film = build(() => {
    heap = cells(100);
    heap.empty();
    show(heap);
    say`One ${() => heap.fill(100, { as: 'good' })}two three four five six seven.`;
  });
  const starts = heap.kids.map(filledAt);

  near(starts[99] + LAST.state, film.lines[0].words.at(-1).end, 0.001);
  near(starts[50] - starts[0], (starts[99] - starts[0]) * (50 / 99), 0.001);
});

test('time: run goes at a constant rate until the sentence ends', () => {
  let level;
  const film = build(() => {
    level = value(0);
    show(number(level));
    say`One ${() => level.run(10)}two three four five. Six.`;
  });
  const from = cueAt(film, 0, 'two');
  const sentenceEnd = film.lines[0].words[4].end;
  const quarter = (sentenceEnd - from) / 4;

  near(level.track.at(from + quarter), 2.5, 0.01);
  near(level.track.at(from + 2 * quarter), 5, 0.01);
  near(level.track.at(sentenceEnd), 10, 0.001);
});

test('time: where the time before its word is free, the others make room for a new thing before the word', () => {
  let a;
  let c;
  const film = build(() => {
    a = box('a');
    c = box('c');
    show(row(a, box('b')));
    say`One two three four five ${() => add(c)}six seven eight nine.`;
  });
  const [cue] = film.cues;
  const late = secondsUntilSeen(film, c, 'six');

  ok(late < 0.1, `seen ${late.toFixed(2)} s after its word`);
  ok(cue.from < cue.at - 0.15, `they set out ${(cue.at - cue.from).toFixed(2)} s before`);
  near(placeAt(film, a, cue.from - 0.02).x, placeAt(film, a, 1).x, 0.5);
  ok(
    placeAt(film, c, cueAt(film, 0, 'six') - 0.02).here < 0.01,
    'the new thing itself comes before it is spoken of',
  );
});

test('time: what is new in a new picture is seen at its word', () => {
  let b;
  const film = build(() => {
    const a = box('a');
    b = box('b');
    show(a);
    say`One two three four five ${() => show(col(a, b))}six seven eight nine.`;
  });
  const late = secondsUntilSeen(film, b, 'six');

  ok(late < 0.1, `seen ${late.toFixed(2)} s after its word`);
});

test('time: nothing sets out before the change before it is finished', () => {
  let a;
  let b;
  const film = build(
    () => {
      a = box('a');
      b = box('b');
      const c = box('c');
      show(row(a, b));
      say`One two three ${() => a.as('good')}four ${() => add(c)}five six seven eight nine.`;
    },
    { times: slowWords },
  );
  const [colouring, adding] = film.cues;
  const coloured = Math.max(...Object.values(a.tracks).map((track) => track.end));

  ok(
    adding.from >= coloured - 0.001,
    `it sets out at ${adding.from.toFixed(2)}, the colour is there at ${coloured.toFixed(2)}`,
  );
  ok(adding.from < adding.at - 0.05, 'the time that is free is not used');
  near(placeAt(film, b, coloured - 0.02).x, placeAt(film, b, colouring.at).x, 0.5);
});

test('time: what is being spoken of does not leave for something that is named later', () => {
  let dog;
  const filmWith = (speak) =>
    build(() => {
      const cat = box('cat');
      const kubelet = box('kubelet');
      dog = box('dog');
      show(row(cat, dog));
      speak(() => show(row(cat, kubelet)));
    });
  const dogIsNamed = filmWith((withoutDog) => {
    say`One two three look at the dog ${withoutDog}kubelet six seven eight nine.`;
  });
  const { here } = placeAt(dogIsNamed, dog, wordStart(dogIsNamed, 0, 'dog') + 0.28);
  ok(here > 0.95, `at its own word the dog is ${here.toFixed(2)} there`);

  const dogIsNotNamed = filmWith((withoutDog) => {
    say`One two three four five six seven ${withoutDog}kubelet nine ten eleven.`;
  });
  const [cue] = dogIsNotNamed.cues;
  ok(cue.from < cue.at - 0.3, 'where it is not spoken of, it goes no earlier');
});
