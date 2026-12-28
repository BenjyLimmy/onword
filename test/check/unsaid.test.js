// Words on the screen that nobody says.
import { test } from 'node:test';
import { box, code, col, say, show } from 'onword';
import { unsaidWords } from '../../src/check/unsaid.js';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

const notesOf = (body) => unsaidWords(build(body)).map(({ text }) => text);

/** What is told of these words on a box, with these sentences after they came. */
const toldOf = (words, ...after) =>
  notesOf(() => {
    show(box(words));
    for (const text of ['One two three.', ...after]) say([text]);
  });

test('unsaid: words of which the voice says none, before or soon after, get one note', () => {
  const [note, ...more] = toldOf('water the garden');
  expectText(
    note,
    /^the voice says no word of "water the garden" at \d+\.\d s: say what it is for/,
  );
  same(more, []);
  same(toldOf('water the garden', 'It was watered.'), [], 'another form of the word');
  same(toldOf('several families', 'It is a family.'), [], 'the plural of the word');
  same(toldOf('water the garden', 'Four five.', 'The garden is large.'), [], 'two sentences later');
  same(toldOf('water the garden', 'Four.', 'Five.', 'Six.', 'The garden is large.').length, 1);
});

test('unsaid: names, numbers, constants and code are not meant', () => {
  same(toldOf('PostgreSQL'), []);
  same(toldOf('order-controller'), []);
  same(toldOf('43 of 300'), []);
  same(toldOf('STATE OPEN'), []);
  same(toldOf('letters.new folder/name'), []);
  same(
    notesOf(() => {
      show(col(code('delete every letter'), box('three')));
      say`One two three.`;
    }),
    [],
  );
});

test('unsaid: several of them are one note', () => {
  const notes = notesOf(() => {
    show(col(box('water the garden'), box('close every window')));
    say`One two three.`;
  });
  same(notes.length, 1);
  expectText(notes[0], /"water the garden" at .*"close every window" at/);
});
