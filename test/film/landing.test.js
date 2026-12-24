// lands: true: a message sets out before its word and is there when the word is said.
import { test } from 'node:test';
import { add, box, cells, link, row, say, sequence, show } from 'onword';
import { LAST } from '../../src/time/index.js';
import { near, ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { cueAt, journeyOf, sentOn } from '../support/probe.js';
import { expectText } from '../support/problems.js';
import { colouredAt } from '../support/tracks.js';

/** From when to when the first message of a line is on its way. */
const journeyOn = (line) => journeyOf(sentOn(line));

test('landing: with lands: true a message sets out before its word, and what it changes changes at the word', () => {
  let b;
  let line;
  const film = build(() => {
    const a = box('a');
    b = box('b');
    line = link(a, b);
    show(row(a, b));
    say`One two three four five ${() => {
      line.send('hey', { lands: true });
      b.as('good');
    }}six seven eight nine.`;
  });
  const [from, to] = journeyOn(line);
  const cue = cueAt(film, 0, 'six');

  near(to, cue, 0.001, 'it lands');
  near(colouredAt(b), cue, 0.001, 'the change');
  ok(to - from > 0.89, `it is on its way for ${(to - from).toFixed(2)} s`);
  same(film.problems, []);
});

test('landing: a message does not set out before the change before it is over', () => {
  let line;
  const film = build(() => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
    line = link(a, b);
    show(row(a, b, c));
    say`One two three ${() => c.as('bad')}four five six ${() => line.send('hey', { lands: true })}seven eight nine.`;
  });
  const [changing, sending] = film.cues;
  const [from, to] = journeyOn(line);
  const changed = changing.at + LAST.state;

  ok(
    from >= changed,
    `it sets out at ${from.toFixed(2)}, the change before is over at ${changed.toFixed(2)}`,
  );
  ok(Math.abs(to - sending.at) < 0.45, 'it lands far from its word');
  same(film.problems, []);
});

test('landing: a message that lands late is told, and what it changes waits for it', () => {
  let b;
  let line;
  const film = build(() => {
    const a = box('a');
    const c = box('c');
    b = box('b');
    line = link(a, b);
    show(row(a, b, c));
    say`One two three ${() => c.as('bad')}four ${() => {
      line.send('hey', { lands: true });
      b.as('good');
    }}five six seven eight.`;
  });
  const [, to] = journeyOn(line);

  expectText(
    film.problems[0]?.what,
    /^what is sent at "five" with lands: true lands [01]\.\d s after it: only 0\.0 s are free/,
  );
  near(colouredAt(b), to, 0.001);
});

test('landing: two messages at one word set out together, and the later one lands at the word', () => {
  let left;
  let right;
  const film = build(() => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
    left = link(a, b);
    right = link(b, c);
    show(row(a, b, c));
    say`One two three four five six seven ${() => {
      left.send('hey', { lands: true });
      right.reply('a longer word', { lands: true });
    }}eight nine ten.`;
  });
  const [leftFrom, leftTo] = journeyOn(left);
  const [rightFrom, rightTo] = journeyOn(right);
  const cue = cueAt(film, 0, 'eight');

  near(leftFrom, rightFrom, 0.001);
  near(leftTo, cue, 0.5);
  near(rightTo, cue, 0.5);
  near(Math.max(leftTo, rightTo), cue, 0.001);
  same(film.problems, []);
});

test('landing: two messages on one line go one after the other, the last lands at the word', () => {
  let line;
  const film = build(() => {
    const a = box('a');
    const b = box('b');
    line = link(a, b);
    show(row(a, b));
    say`One two three four five six seven eight nine ${() => {
      line.send('hey', { lands: true });
      line.reply('yes', { lands: true });
    }}ten eleven.`;
  });
  const [, askedUntil] = journeyOf(sentOn(line, 0));
  const [answeredFrom, answeredUntil] = journeyOf(sentOn(line, 1));

  near(askedUntil + 0.4, answeredFrom, 0.2);
  near(answeredUntil, cueAt(film, 0, 'ten'), 0.001);
  same(film.problems, []);
});

test('landing: a message in a sequence lands at its word too', () => {
  let b;
  const film = build(() => {
    const a = box('a');
    b = box('b');
    const calls = sequence([a, b]);
    show(calls);
    say`One two three four five now ${() => {
      calls.message(a, b, 'hey', { lands: true });
      b.as('good');
    }}six seven eight.`;
  });

  near(colouredAt(b), cueAt(film, 0, 'six'), 0.001);
  same(film.problems, []);
});

test('landing: a line that comes in the same function comes with its message', () => {
  let b;
  let line;
  const film = build(() => {
    const a = box('a');
    b = box('b');
    line = link(a, b);
    show(row(a, b));
    say`One two three four five six seven ${() => {
      add(line);
      line.send('hey', { lands: true });
      b.as('good');
    }}eight nine.`;
  });
  const cue = cueAt(film, 0, 'eight');

  near(colouredAt(b), cue, 0.001);
  ok(line.seen.keys.at(-1).t < cue - 1.2, 'the line comes at the word');
  same(film.problems, []);
});

test('landing: right after a new picture there is no time for it, and that is said', () => {
  const film = build(() => {
    const a = box('a');
    const b = box('b');
    const line = link(a, b);
    show(a);
    say`One two three four ${() => {
      show(row(a, b));
      line.send('hey', { lands: true });
    }}five six seven eight nine ten.`;
  });

  expectText(film.problems[0]?.what, /^lands: true cannot be kept at "five"/);
});

test('landing: without it a message sets out at its word', () => {
  let line;
  const film = build(() => {
    const a = box('a');
    const b = box('b');
    line = link(a, b);
    show(row(a, b));
    say`One two three four five ${() => line.send('hey', { lands: false })}six seven eight nine.`;
  });
  const [from] = journeyOn(line);

  near(from, cueAt(film, 0, 'six'), 0.001);
});

test('landing: a verb that sends nothing does not take it', () => {
  const film = build(() => {
    const heap = cells(3);
    heap.empty();
    show(heap);
    say`One two ${() => heap.fill(2, { lands: true })}three four.`;
  });

  expectText(film.problems[0]?.what, /cells\.fill\(\) has no option "lands"/);
});
