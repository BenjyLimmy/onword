// --says 98-101: the sentences of a film by their numbers.
import { test } from 'node:test';
import { ask, box, say, show } from 'onword';
import { story } from '../../src/check/story.js';
import { nameOfSays, readSays, saidIn, stretchesOfSays } from '../../src/cli/says.js';
import { near, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

const film = build(() => {
  show(box('store'));
  say`The store has it. And it never forgets one!`;
  ask`Who tells the worker about it?`;
  say`Nobody does. It asks by itself, 2.5 times a second.`;
});

test('says: a sentence has the number that check and the strips give it', () => {
  same(
    saidIn(film).map(({ n, text }) => [n, text.replace(/^– /, '')]),
    story(film).map(({ n, text }) => [n, text]),
  );
});

test('says: a stretch goes from a little before the first word to the first word of what follows, the last one to the end', () => {
  const said = saidIn(film);
  const [two, last] = stretchesOfSays('2-3, 5', said, film.duration);
  same([two.first, two.last, last.first, last.last], [2, 3, 5, 5]);
  near(two.from, said[1].from - 0.4, 0.001);
  near(two.to, said[3].from, 0.001);
  near(last.to, film.duration, 0.001);
  same(stretchesOfSays('1', said, film.duration)[0].from >= 0, true);
  same(nameOfSays('2-3, 5'), 'says-2-3,5');
});

test('says: numbers that are none of the film are told with how many there are', () => {
  for (const says of ['0', '6', '3-2', '4-6', 'x', '1.5', '', '1,', '-2']) {
    let told = 'nothing';
    try {
      readSays(says, saidIn(film));
    } catch (error) {
      told = error.message;
    }
    expectText(told, /: give the numbers of sentences, 98-101 or 13,19; the film has 5$/);
  }
});
