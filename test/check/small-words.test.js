// The smallest words of each picture: which of them are told of, and that they refuse nothing.
import { test } from 'node:test';
import { box, col, custom, row, say, show, table, zoom } from 'onword';
import { smallestWords } from '../../src/check/small-words.js';
import { same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { expectText } from '../support/problems.js';

/** A drawing with one word of this size at each of these places. */
const drawing = (words) =>
  custom({
    w: 1600,
    h: 800,
    name: 'the yard',
    places: { left: [150, 40, 800, 450] },
    draw(pen) {
      for (const [i, [text, size]] of words.entries()) {
        pen.text(text, 200, 100 + i * 120, { size, align: 'left' });
      }
    },
  });

const remarksOn = (film) => smallestWords(film).map(({ text }) => text);

/** The remarks on a film that shows this and refuses nothing for the size of a word. */
function remarksWith(show) {
  const film = build(show);
  same(
    problemsOf(film).filter((what) => /px high/.test(what)),
    [],
  );
  return remarksOn(film);
}

test('check: the smallest words of a drawing are told of, with their size, how many more there are and what to write', () => {
  const [found, ...more] = remarksWith(() => {
    show(
      drawing([
        ['a gate', 60],
        ['a key', 42],
        ['a lock', 40],
      ]),
    );
    say`One two three four.`;
  });
  expectText(found, /"a lock" in custom "the yard" is 40 px high, the smallest of this picture/);
  expectText(found, /\(1 more is hardly larger\)/);
  expectText(found, /size: 52/);
  same(more, []);
});

test('check: words that are read without trouble are not told of', () => {
  const found = remarksWith(() => {
    show(
      drawing([
        ['a gate', 44],
        ['a key', 52],
      ]),
    );
    say`One two three four.`;
  });
  same(found, []);
});

test('check: a table that is so wide that it was made smaller is told of, one that has room is not', () => {
  const wide = remarksWith(() => {
    show(
      table(
        ['the way', 'who carries all bytes', 'what fails when it stops', 'what it costs you'],
        [['through the server', 'your own server', 'every upload under way', 'nothing more']],
      ),
    );
    say`One two three four.`;
  });
  same(wide.length, 1);
  expectText(wide[0], /in table .*3[67] px high.*fewer or shorter words/);

  const narrow = remarksWith(() => {
    show(table(['the way', 'the price'], [['through the server', 'nothing more']]));
    say`One two three four.`;
  });
  same(narrow, []);
});

test('check: what the camera made large once was read, and is not told of', () => {
  const found = remarksWith(() => {
    const yard = drawing([['a key', 40]]);
    show(yard);
    say`One ${() => zoom(yard.at('left'), { d: 1 })}two three four five six seven.`;
  });
  same(found, []);
});

test('check: small words that stay from picture to picture are told of once', () => {
  const found = remarksWith(() => {
    const yard = drawing([['a key', 40]]);
    show(yard);
    say`One two three four.`;
    show(col(yard));
    say`One two three four.`;
    show(row(box('a'), box('b')));
    say`One two three four.`;
  });
  same(found.length, 1);
});
