// What comes in cut off, for the camera is still near something that stays.
import { test } from 'node:test';
import { box, custom, row, say, show, text, zoom } from 'onword';
import { comeCutOff } from '../../src/check/cut-off.js';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

/** A drawing that is seen from very near; then `next` shows the next picture. */
const notesOf = (next, between = () => {}) => {
  const film = build(() => {
    const land = custom({
      w: 1920,
      h: 1080,
      name: 'the land',
      places: { town: [400, 500, 160, 90], port: [1400, 500, 320, 180] },
      draw: (pen) => pen.rect(100, 400, 1700, 300, { stroke: 'ink' }),
    });
    show(land);
    zoom(land.at('town'));
    say`One two three four five six.`;
    between();
    say`Then ${() => next(land, text('a note over the whole land'))}two three four five six seven eight.`;
  });
  return comeCutOff(film).map((note) => note.text);
};

test('check: what comes in cut off beside something that stays gets a note, with what mends it', () => {
  const [found, ...more] = notesOf((land, note) => show(land, note));
  expectText(
    found,
    /^"a note over the whole\.\.\." comes in cut off .* for 0\.\d s, .*: send it back at an earlier word, with zoom\(\)$/,
  );
  same(more, []);
  const [near] = notesOf((land, note) => {
    show(land, note);
    zoom(land.at('port'));
  });
  expectText(near, /: write that zoom at a later word/);
});

test('check: nothing is cut off where the camera went back before, or where nothing stays', () => {
  const back = () => say`Now ${() => zoom()}back to the whole of it.`;
  same(
    notesOf((land, note) => show(land, note), back),
    [],
  );
  same(
    notesOf((_land, note) => show(row(box('the plan'), note))),
    [],
  );
});
