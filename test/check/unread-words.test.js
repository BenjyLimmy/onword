// Words that are there and cannot be read: they flash, or go before anybody has read them.
import { test } from 'node:test';
import { board, box, code, custom, number, row, say, show } from 'onword';
import { wordsThatFlash, wordsTooBrief } from '../../src/check/unread-words.js';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

/** A drawing with one state, in which `words(s)` gives each text with how strong it is and where. */
const drawing = (words, state = { at: 0 }) =>
  custom({
    w: 1200,
    h: 400,
    name: 'the drawing',
    state,
    draw(pen, s) {
      for (const [text, alpha, x = 0, y = 200] of words(s)) {
        if (alpha > 0) pen.group({ alpha }, () => pen.text(text, x, y, { size: 60 }));
      }
    },
  });

/** The remarks on a film in which one thing stands, and something happens to it in the middle of a sentence. */
const notesOn = (find, make, change, more = () => {}) =>
  find(
    build(() => {
      const pic = make();
      show(pic);
      say`Here is the first of all of them. ${() => change(pic)}And that is how it goes on from there, as long as it runs.`;
      more(pic);
      say`Nothing else happens in the time that is left for us here.`;
    }),
  );

const between = (at, from, to) => Number(at > from && at < to);

test('flash: words that are seen only between two states are told, with the line, how long, and the repair', () => {
  const [{ line, text, fix }, ...more] = notesOn(
    wordsThatFlash,
    () => drawing(({ at }) => [['the lock is gone', between(at, 0.3, 0.7)]]),
    (pic) => pic.to({ at: 1 }, { d: 0.6, even: true }),
  );
  same(more, []);
  same(line > 0, true);
  expectText(text, /^"the lock is gone" flashes: seen for 0\.[23] s, and gone/);
  expectText(fix, /\.jump\(\)/);
});

test('flash: several texts of one moment are one remark', () => {
  const [{ text }, ...more] = notesOn(
    wordsThatFlash,
    () =>
      drawing(({ at }) =>
        ['one place', 'two workers', 'three rows', 'four hours'].map((words, i) => [
          words,
          between(at, 0.3, 0.7),
          0,
          50 + 90 * i,
        ]),
      ),
    (pic) => pic.to({ at: 1 }, { d: 0.6, even: true }),
  );
  same(more, []);
  expectText(text, /^"one place", "two workers", "three rows" and 1 more flash/);
});

test('flash: a number that counts, one thing or several, and words that somebody writes are no flash', () => {
  const quiet = (make, change) => same(notesOn(wordsThatFlash, make, change), []);
  const looks = number(0, 'looks', { one: 'look' });
  quiet(
    () => row(looks, box('a')),
    () => looks.to(9),
  );
  quiet(
    () => drawing(({ at }) => [[`${Math.round(at)} ${Math.round(at) === 1 ? 'job' : 'jobs'}`, 1]]),
    (pic) => pic.to({ at: 9 }, { d: 1.2 }),
  );
  quiet(
    () => code('const a = 1;'),
    (pic) => pic.type('const server = listen(80);'),
  );
});

test('flash: words on their way, and the same words in the next picture, are no flash', () => {
  same(
    notesOn(
      wordsThatFlash,
      () => drawing(({ at }) => [['convert 48', between(at, 0.1, 0.9), 900 * at]]),
      (pic) => pic.to({ at: 1 }, { d: 0.4, even: true }),
    ),
    [],
  );
  same(
    notesOn(
      wordsThatFlash,
      () => drawing(() => [['the table', 1]]),
      () => show(drawing(() => [['the table', 1, 100]])),
    ),
    [],
  );
});

const NOTE = { x: 960, y: 800 };
const WHOLE = 'all still at work and all rows free';
const withNote = () => board({ server: { x: 960, y: 240, w: 600, h: 120 } });
/** The words come at one word of a sentence, and go `after` it. */
const briefly = (words, line) =>
  wordsTooBrief(
    build(() => {
      const pic = withNote();
      show(pic);
      say`Here is the first of all of them.`;
      line(pic, words);
      say`Nothing else happens in the time that is left for us here.`;
    }),
  );

test('brief: new words that go before they can be read are told, with how long, how many and what they need', () => {
  const [{ line, text, fix }, ...more] = briefly(WHOLE, (pic, words) => {
    say`The database ${() => pic.to({ note: { words, ...NOTE } })}moves over to ${() => pic.to({ note: null })}another one and that is how it goes on from there.`;
  });
  same(more, []);
  same(line > 0, true);
  expectText(
    text,
    /^"all still at work and all rows free" can be read for 1\.\d s, and 8 words need 2\.\d s/,
  );
  expectText(fix, /^let it come at an earlier word or stay into the next sentence/);
});

test('brief: words that stand long enough, that the voice says, or that were read before are not told', () => {
  same(
    briefly(WHOLE, (pic, words) => {
      say`The database ${() => pic.to({ note: { words, ...NOTE } })}moves over to another one and that is how ${() => pic.to({ note: null })}it goes on from there.`;
    }),
    [],
  );
  same(
    briefly('all are still at work and all of the rows are free', (pic, words) => {
      say`Now ${() => pic.to({ note: { words, ...NOTE } })}all are still at work and ${() => pic.to({ note: null })}all of the rows are free from there on.`;
    }),
    [],
  );
  same(
    briefly(WHOLE, (pic, words) => {
      say`The database ${() => pic.to({ note: { words, ...NOTE } })}moves over to another one and that is how it goes on.`;
      say`Then it is quiet for a while. ${() => pic.to({ note: null })}And that is how it goes on from there.`;
      say`Once more it ${() => pic.to({ note: { words, ...NOTE } })}moves over to that one ${() => pic.to({ note: null })}and that is how it goes on from there.`;
    }),
    [],
  );
});
