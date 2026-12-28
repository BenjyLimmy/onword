// The list of all parts that stands there while nobody speaks.
import { test } from 'node:test';
import { box, part, say, show } from 'onword';
import { silentLists } from '../../src/check/silent-lists.js';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

/** A film of so many parts, each with a title that takes long to read. */
const filmOf = (count, optionsOf = () => ({})) =>
  build(() => {
    for (let i = 1; i <= count; i++) {
      const found = 'one two three four five six';
      part(`What does the store cost in part ${i}`, { found, ...optionsOf(i) });
      show(box(`store ${i}`));
      say`One two three four five.`;
    }
  });

test('silent lists: from the fourth part on, all in one note', () => {
  const film = filmOf(5);
  const [{ line, text }, ...more] = silentLists(film);
  same([line, more], [film.chapters[3].line, []]);
  expectText(
    text,
    /^the list of the parts stands there while nobody speaks: part 4 \(line \d+\) \d+\.\d s, part 5 \(line \d+\) \d+\.\d s\. .*\{ list: false \}/,
  );
});

test('silent lists: three parts are none too many, and a card without the list is none', () => {
  same(silentLists(filmOf(3)), []);
  same(silentLists(filmOf(5, (i) => (i > 3 ? { list: false } : {}))), []);
});
