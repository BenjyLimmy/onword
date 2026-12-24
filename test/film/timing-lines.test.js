// Time between lines and across them: rests, pause(), the last picture, exact word times.
import { test } from 'node:test';
import { ask, box, cells, link, number, pause, remove, row, say, show, text, value } from 'onword';
import { REST } from '../../src/time/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { emptySpace } from '../support/drawings.js';
import { cueAt, pictureSetsOut, placeAt, propAt, wordStart } from '../support/probe.js';
import { expectText } from '../support/problems.js';
import { colouredAt } from '../support/tracks.js';

/** Seconds of silence between a line and the next. */
const silenceAfter = (film, line) =>
  film.lines[line + 1].words[0].start - film.lines[line].words.at(-1).end;

test('time: the gap after a line waits for a change that follows a journey', () => {
  let b;
  const film = build(() => {
    const a = box('a');
    b = box('b');
    const line = link(a, b);
    show(row(a, b), line);
    say`one two ${() => {
      line.send('x');
      b.set({ sub: 'got it' });
    }}three`;
    say`four five six`;
  });
  const change = b.tracks.sub.keys.find((key) => key.to === 'got it');
  const changed = change.t + change.d;
  const nextLine = film.lines[1].start;

  ok(changed <= nextLine + 0.001, `set until ${changed}, next line ${nextLine}`);
});

test('time: a change that has to wait too long for a message names the message, and where it was sent', () => {
  const filmWith = (gapPx) =>
    build(() => {
      const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
      const line = link(a, b);
      show(row(a, emptySpace(gapPx), b, c), line);
      say`one ${() => line.send('B')}two ${() => c.set({ sub: 'x' })}three ${() => line.send('C')}four five six seven`;
    });
  const shortWay = filmWith(10);
  const longWay = filmWith(400);

  same(shortWay.problems, []);
  expectText(
    longWay.problems[0]?.what,
    /^the change at "three" begins 1\.\d s before "B", sent is over \(at "two" on line \d+\)$/,
  );
});

test('time: a line that nothing has to wait for comes after the usual rest', () => {
  const film = build(() => {
    show(box('a'));
    say`One two.`;
    say`Three four.`;
  });

  near(silenceAfter(film, 0), REST.line, 0.035);
});

test('time: the gap between lines stretches until everything has arrived', () => {
  let b;
  const film = build(() => {
    const a = box('a');
    b = box('b');
    show(a);
    say`One two.`;
    show(row(a, b));
    say`Three four.`;
  });
  const comes = b.seen.keys.at(-1).t;

  ok(film.lines[1].start >= comes + 0.5, 'the line began before the box was there');
});

test('time: the gap between lines stretches until a long text could be read', () => {
  const film = build(() => {
    show(box('a'));
    say`One two${() => show(text('a text of twelve words that somebody has to read on the screen'))}.`;
    say`Three four.`;
  });
  const gap = film.lines[1].start - film.lines[0].end;

  ok(gap > 1.6, `only ${gap} s to read the text`);
});

test('time: pause adds its seconds', () => {
  const film = build(() => {
    show(box('a'));
    say`One two.`;
    pause(1);
    say`Three four.`;
  });

  near(film.lines[1].start - film.lines[0].end, 1.2, 0.035);
});

test('time: the last picture holds 2 s', () => {
  const film = build(() => {
    show(box('a'));
    say`One two.`;
  });

  near(film.duration - film.lines[0].end, 2, 0.001);
});

test('time: a function at the end of the text runs when the line ends', () => {
  let a;
  const film = build(() => {
    a = box('a');
    show(a);
    say`One two three.${() => a.as('good')}`;
  });

  near(colouredAt(a), film.lines[0].end, 0.001);
});

test('time: changes off stage are the starting state, and an exit is not disturbed by them', () => {
  let count;
  const film = build(() => {
    count = number(5);
    count.to(7);
    show(count);
    say`One ${() => {
      show(box('b'));
      count.to(99);
    }}two three four.`;
  });
  const leaves = pictureSetsOut(film, 0, 'two');

  near(propAt(film, count, 'value', 0), 7);
  near(propAt(film, count, 'value', leaves + 0.45), 7);
  same(placeAt(film, count, leaves + 0.55).here, 0, 'it has not left:');
});

test('time: the body runs again until every way and rest is known, and reads true state each time', () => {
  let runs = 0;
  let read;
  build(() => {
    runs++;
    read = [];
    const level = value(2);
    const heap = cells(4);
    show(heap);
    read.push(level.now);
    say`One ${() => {
      level.to(8);
      read.push(level.now);
    }}two three.`;
    read.push(level.now, heap.now.n);
  });

  ok(runs > 1 && runs < 7, `${runs} runs`);
  same(read, [2, 8, 8, 4]);
});

test('time: reset returns to what was first shown', () => {
  let count;
  const film = build(() => {
    count = number(1);
    count.to(3);
    show(count);
    say`One ${() => count.to(9)}two three. ${() => count.reset()}Four five six.`;
  });

  near(propAt(film, count, 'value', film.duration), 3);
});

test('time: a question comes after a longer rest than a line, and so does the answer', () => {
  const film = build(() => {
    show(box('a'));
    say`One two.`;
    ask`Three?`;
    say`Four.`;
  });

  near(silenceAfter(film, 0), REST.turn, 0.035);
  near(silenceAfter(film, 1), REST.question, 0.035);
});

test('time: words may be split over several lines of the file', () => {
  const film = build(() => {
    show(box('a'));
    say`One
      two.`;
  });

  same(film.lines[0].text, 'One two.');
});

test('time: exact word times are used where the voice has them, by speaker and text', () => {
  const spoken = {
    words: [
      [0.1, 0.9],
      [2, 3],
    ],
    duration: 3.2,
  };
  const film = build(
    () => {
      show(box('a'));
      say`One two.`;
    },
    { times: (who, line) => (who === 'narrator' && line === 'One two.' ? spoken : null) },
  );
  const [line] = film.lines;

  near(line.words[1].start - line.start, 2, 0.001);
  near(line.end - line.start, 3.2, 0.001);
});

test('time: what is removed is gone at the end', () => {
  let b;
  const film = build(() => {
    b = box('b');
    show(row(box('a'), b));
    say`One ${() => remove(b)}two three four.`;
  });

  near(placeAt(film, b, film.duration).here, 0);
  same(problemsOf(film), []);
});

test('time: what is changed before it is shown takes no time, also one after the other', () => {
  let heap;
  const film = build(() => {
    show(box('a'));
    say`One two ${() => {
      heap = cells(20);
      heap.empty();
      show(heap);
    }}three ${() => {}}four five six seven eight.`;
  });
  const word = wordStart(film, 0, 'three');
  const emptiedInSight = heap.kids.filter((cell) => cell.tracks.on.keys.some(({ t }) => t > word));

  same(emptiedInSight.length, 0);
});

test('time: a text that is typed is not there before its first letter', () => {
  let command;
  const film = build(() => {
    command = text('kubectl get pods');
    show(row(box('a'), command));
    say`One two ${() => command.type()}three four five six seven.`;
  });
  const typedAt = (t) => propAt(film, command, 'typed', t);

  near(typedAt(0), 0);
  near(typedAt(cueAt(film, 0, 'three') + 0.3), 0.5, 0.1);
  near(typedAt(film.duration), 1);
});
