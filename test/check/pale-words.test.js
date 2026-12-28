// Words that go while others come in the same place.
import { test } from 'node:test';
import { board, say, show } from 'onword';
import { wordsInTurn } from '../../src/check/pale-words.js';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

const GOOD = { words: 'one transaction', x: 960, y: 540 };
const PRICE = { words: 'yours to build', x: 960, y: 540 };

/** A board on which one line of words stands, and what happens to it at a word. */
const notesOn = (change) => {
  const film = build(() => {
    const pic = board({ server: { x: 960, y: 240, w: 600, h: 120 }, good: GOOD });
    show(pic);
    say`This is the good side of all of it. ${() => change(pic)}And that is what you pay for it, as long as it runs.`;
  });
  same(film.problems, []);
  return wordsInTurn(film);
};

test('pale: words that go while others come in the same place are told, with the seconds and the repair', () => {
  const [{ text, fix }, ...more] = notesOn((pic) => pic.to({ good: null, price: PRICE }));
  same(more, []);
  expectText(
    text,
    /^"one transaction" goes while "yours to build" comes in the same place: for 0\.\d s/,
  );
  expectText(fix, /^let the first go at an earlier word/);
});

test('pale: nothing is told when the place is another one, or the words of one text change', () => {
  same(
    notesOn((pic) => pic.to({ good: null, price: { ...PRICE, y: 800 } })),
    [],
  );
  same(
    notesOn((pic) => pic.to({ good: { words: 'yours to build' } })),
    [],
  );
});
