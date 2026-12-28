// A pause that adds nothing to the silence that is there anyway.
import { test } from 'node:test';
import { ask, box, pause, say, show } from 'onword';
import { pausesForNothing } from '../../src/check/pauses.js';
import { near, ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

/** Two sentences with this between them, and a new picture at the first word of the second or not. */
const filmWith = (between, { picture = true, voice = say } = {}) =>
  build(() => {
    show(box('one'));
    say`One two three four five.`;
    between();
    if (picture) voice`${() => show(box('two'))}One two three four five.`;
    else voice`One two three four five.`;
  });

const silenceOf = ({ lines: [before, after] }) => after.words[0].start - before.words.at(-1).end;

test('pauses: one that adds nothing before a new picture is told, with the seconds that would add one', () => {
  const film = filmWith(() => pause(1));
  near(
    silenceOf(film),
    silenceOf(filmWith(() => {})),
    0.01,
    'it adds something, so this shows nothing:',
  );
  const [{ text }] = pausesForNothing(film);
  expectText(text, /^pause\(1\) on line \d+ \(\d\.\d s\) adds nothing/);
  const longer = Number(text.match(/for a second more write pause\(([\d.]+)\)/)[1]);
  near(silenceOf(filmWith(() => pause(longer))) - silenceOf(film), 1, 0.1);
});

test('pauses: one that is heard is not told: without a new picture, or longer than it', () => {
  for (const film of [
    filmWith(() => pause(1), { picture: false }),
    filmWith(() => pause(4)),
    filmWith(() => {}),
  ])
    same(pausesForNothing(film), []);
});

test('pauses: before the other voice a short one adds nothing', () => {
  const film = filmWith(() => pause(0.5), { picture: false, voice: ask });
  same(pausesForNothing(film).length, 1);
});

test('pauses: several are one note, with the line of each', () => {
  const film = build(() => {
    show(box('one'));
    say`One two three.`;
    pause(1);
    say`${() => show(box('two'))}One two three.`;
    pause(0.2);
    say`One two three.`;
  });
  const [{ text }, ...more] = pausesForNothing(film);
  same(more, []);
  ok(/^pause\(1\) on line \d+ .*, pause\(0\.2\) on line \d+ .* add nothing/.test(text), text);
});
