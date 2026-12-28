// Words that go while others come in the same place.
import { test } from 'node:test';
import { board, custom, say, show } from 'onword';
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

/** A drawing in which one text gives way to another while a state goes from 0 to 1. */
const turning = (first, second, { x = 0 } = {}) =>
  custom({
    w: 1200,
    h: 400,
    name: 'the drawing',
    state: { at: 0 },
    draw(pen, { at }) {
      pen.group({ alpha: 1 - at }, () => pen.text(first, 0, 200, { size: 60 }));
      pen.group({ alpha: at }, () => pen.text(second, x, 200, { size: 60 }));
    },
  });

const notesOnTurn = (...words) =>
  wordsInTurn(
    build(() => {
      const pic = turning(...words);
      show(pic);
      say`This is the good side of all of it. ${() => pic.to({ at: 1 }, { d: 0.8, even: true })}And that is what you pay for it, as long as it runs.`;
    }),
  );

test('pale: words of one drawing that lie on each other in the change are told too, and in another place they are not', () => {
  // where one is as strong as the other has lost, the pen lets the first go before the second comes: here both are strong in the middle
  const film = build(() => {
    const pic = custom({
      w: 1200,
      h: 400,
      name: 'the drawing',
      state: { at: 0 },
      draw(pen, { at }) {
        pen.group({ alpha: Math.min(1, 1.6 - 1.6 * at) }, () =>
          pen.text('safe to repeat', 0, 200, { size: 60 }),
        );
        pen.group({ alpha: Math.min(1, 1.6 * at) }, () =>
          pen.text('one job to one worker', 0, 200, { size: 60 }),
        );
      },
    });
    show(pic);
    say`This is the good side of all of it. ${() => pic.to({ at: 1 }, { d: 0.8, even: true })}And that is what you pay for it, as long as it runs.`;
  });
  const [{ text }, ...more] = wordsInTurn(film);
  same(more, []);
  expectText(text, /^"safe to repeat" goes while "one job to one worker" comes in the same place/);
  same(notesOnTurn('safe to repeat', 'one job to one worker', { x: 700 }), []);
});
