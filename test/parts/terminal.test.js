// terminal: typing, output, scrolling and titles.
import { test } from 'node:test';
import { box, row, say, show, terminal } from 'onword';
import { linesOf } from '../../src/parts/terminal/output.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import {
  bottom,
  clearWordsAt,
  cueAt,
  momentsBetween,
  placeAt,
  propAt,
  textsAt,
  wordsAt,
} from '../support/probe.js';
import { expectAmong } from '../support/problems.js';
import { sentenceAt } from '../support/screen.js';
import { toldBy } from '../support/told.js';

test('terminal: the command is typed, then the lines come one by one, then a new prompt; what follows waits', () => {
  let waiting;
  const film = build(() => {
    const laptop = terminal('laptop');
    waiting = box('b');
    show(row(laptop, waiting));
    say`Now ${() => {
      laptop.run('ls', ['one', 'two', 'three']);
      waiting.as('good');
    }}we look at what there is in here, line after line.`;
  });

  const start = cueAt(film, 0, 'we');
  const secondOf = (word) =>
    momentsBetween(start, start + 4).find((t) => clearWordsAt(film, t).includes(word)) ?? Infinity;
  const [command, ...lines] = ['ls', 'one', 'two', 'three'].map(secondOf);
  let last = command;
  for (const line of lines) {
    ok(line > last + 0.03, `the lines come at ${[command, ...lines]}`);
    last = line;
  }
  same(wordsAt(film, film.duration).filter((word) => word === '$ ').length, 2, 'prompts:');
  ok(propAt(film, waiting, 'hue', last - 0.1) === null, 'the box did not wait');
});

test('terminal: a table stands in columns; a name marks its line, other words themselves; the newest counts', () => {
  const film = build(() => {
    const shell = terminal();
    shell.run('a', [
      ['NAME', 'READY'],
      ['web-1', '1/1'],
      ['web-20', '0/1'],
    ]);
    show(shell);
    say`Look ${() => shell.mark('web-20')}at the last. ${() => shell.mark('0/1')}It is not ready. ${() => {
      shell.print('web-20 again');
      shell.at('web-20').as('good');
    }}Now it is.`;
  });

  const lines = wordsAt(film, 1);
  ok(
    ['NAME     READY', 'web-1    1/1', 'web-20   0/1'].every((line) => lines.includes(line)),
    lines.join('|'),
  );
  const [ofLine, ofWord] = film.marks.map((mark) => placeAt(film, mark.target, mark.from + 0.4).w);
  ok(ofLine > 500 && ofWord < 130, `the rings are ${ofLine} and ${ofWord} px wide`);
  const green = textsAt(film, film.duration).filter((item) => item.fill === 'green.ink');
  same(
    green.map((item) => item.text),
    ['web-20 again'],
  );
});

test('terminal: when it is full it scrolls, its window keeps its size, and what has left cannot be pointed at', () => {
  const thirtyLines = Array.from({ length: 30 }, (_, i) => `line ${i + 1}`);
  let log;
  const film = build(() => {
    log = terminal('log');
    show(log);
    say`Now ${() => log.print(thirtyLines)}it says a lot, one line after the other, without an end. ${() => log.mark('line 7')}What was that?`;
  });

  const frame = placeAt(film, log, film.duration);
  near(placeAt(film, log, 0).h, frame.h);
  const lines = textsAt(film, film.duration).filter((item) => item.text.startsWith('line '));
  same([lines[0].text, lines.at(-1).text], ['line 20', 'line 30']);
  ok(
    lines.every((line) => line.y0 > frame.y && line.y1 < bottom(frame)),
    'a line is outside',
  );
  same(film.problems.length, 1);
  expectAmong(toldBy(film), /has no piece 'line 7'/);
  ok(!sentenceAt(film, 0).includes('$'), 'a log has a prompt');
});

test('terminal: run without output keeps running, print adds to it, the next run gives a new prompt; it comes back as it was', () => {
  const film = build(() => {
    const shell = terminal();
    show(shell);
    say`Now ${() => shell.run('serve')}we start it. ${() => shell.print('ready')}It speaks. ${() => show(box('b'))}Away it goes. ${() => {
      show(shell);
      shell.run('ls', 'x');
    }}And here again it is, with more.`;
  });
  same(sentenceAt(film, cueAt(film, 0, 'It') + 0.6), 'serve $  serve ready');
  same(sentenceAt(film, film.duration), 'ls $  serve ready $  ls x $ ');
});

test('terminal: without a title it is called after its command', () => {
  let shell;
  const film = build(() => {
    shell = terminal();
    show(shell);
    say`one ${() => shell.run('git show 4e2', 'parent b71')}two three four five.`;
  });
  same(problemsOf(film), []);
  const words = clearWordsAt(film, film.duration);
  ok(words.includes('git show'), `it is called otherwise: ${words}`);
  const [before, after] = [0.1, film.duration].map((t) => placeAt(film, shell, t).h);
  near(before, after, 0.01);
});

test('terminal: a title that names another command is told', () => {
  const showsUnder = (title) =>
    build(() => {
      const shell = terminal(title);
      show(shell);
      say`one ${() => shell.run('git show 4e2')}two three.`;
    });
  expectAmong(toldBy(showsUnder('git log')), /is called "git log" and runs "git show 4e2"/);
  same(toldBy(showsUnder('laptop')), []);
});

test('terminal: cells beyond the header row stand in columns too', () => {
  same(linesOf([['name'], ['web', '2d', 'up'], ['database', '14d', 'up']]), [
    'name',
    'web        2d    up',
    'database   14d   up',
  ]);
});
