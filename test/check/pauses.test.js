// A pause that adds nothing to the silence that is there anyway.
import { test } from 'node:test';
import { ask, box, pause, row, say, show, think, value } from 'onword';
import { findings } from '../../src/check/pace-findings.js';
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

test('pauses: one that adds nothing before a new picture is told, with how long that picture stands still, and what makes it longer', () => {
  const film = filmWith(() => pause(1));
  near(
    silenceOf(film),
    silenceOf(filmWith(() => {})),
    0.01,
    'it adds something, so this shows nothing:',
  );
  const [{ text }] = pausesForNothing(film);
  expectText(
    text,
    /^pause\(1\) on line \d+ \(nobody speaks for \d\.\d s anyway, and the picture stands still for \d\.\d s until it goes\) adds nothing: for a picture that has to stand longer write rest\(3\) in its place/,
  );
  const [stands] = text.match(/[\d.]+(?= s until it goes)/);
  near(Number(stands), film.pictures[1].t, 0.06, 'it stands from the first frame on');
});

test('pauses: before the other voice, where no picture goes, the note says what would add a second', () => {
  const filmFor = (seconds) => filmWith(() => pause(seconds), { picture: false, voice: ask });
  const [{ text }] = pausesForNothing(filmFor(0.5));
  expectText(text, /^pause\(0\.5\) on line \d+ \(nobody speaks for \d\.\d s anyway\) adds nothing/);
  const longer = Number(text.match(/for a second more write pause\(([\d.]+)\)/)[1]);
  near(silenceOf(filmFor(longer)) - silenceOf(filmFor(0.5)), 1, 0.1);
});

test('pauses: one that is heard is not told: without a new picture, or longer than it', () => {
  for (const film of [
    filmWith(() => pause(1), { picture: false }),
    filmWith(() => pause(4)),
    filmWith(() => {}),
  ])
    same(pausesForNothing(film), []);
});

test('pauses: one without which the film is refused for its silence is not told', () => {
  const withMoves = (between) =>
    build(() => {
      const [n, m] = [value(0), value(0)];
      show(row(box(n), box(m)));
      say`One two three four ${() => n.run(1)}five.`;
      m.run(1);
      between();
      say`${() => show(box('two'))}One two three four five.`;
    });
  const refused = (film) => findings(film).filter(({ kind }) => kind === 'silence');
  const [paused, without] = [withMoves(() => pause(1)), withMoves(() => {})];
  near(silenceOf(paused), silenceOf(without), 0.01, 'it adds something, so this shows nothing:');
  same(refused(without).length, 1);
  same([refused(paused), pausesForNothing(paused)], [[], []]);
});

test('pauses: time to think is none, for its sign is seen', () => {
  const film = filmWith(() => think(3));
  same([film.rests.length, pausesForNothing(film)], [1, []]);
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
