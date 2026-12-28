// What the edge of the screen cuts while the camera rests near something else.
import { test } from 'node:test';
import { box, custom, row, say, show, zoom } from 'onword';
import { cutByEdge } from '../../src/check/cut-by-edge.js';
import { near, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

/** Words of a drawing at these places, [x, y, w, h] round the first two for the camera; it goes there with the second sentence and back with the third. */
const nearTo = (place, words, more = {}) =>
  build(() => {
    const map = custom({
      w: 1920,
      h: 1080,
      name: 'the map',
      places: { place },
      draw(pen) {
        pen.rect(0, 0, 1920, 1080, { fill: 'blue.soft' });
        for (const [text, x, y] of words) pen.text(text, x, y, { size: 60, ...more });
      },
    });
    show(map);
    say`One two three four five.`;
    say`Now ${() => zoom(map.at('place'))}one two three four five six seven eight nine ten.`;
    say`Then ${() => zoom()}one two three four five.`;
  });

const PLACE = [100, 100, 800, 450];

test('cut by the edge: a word is told with the seconds from which until which the camera rests there', () => {
  const film = nearTo(PLACE, [
    ['phone', 300, 300],
    ['database', 880, 500],
  ]);
  const [{ t, line, text }, ...more] = cutByEdge(film);
  same([line, more], [film.lines[1].line, []]);
  expectText(
    text,
    /^"database" is cut by the edge of the screen from \d+\.\d to \d+\.\d s, while the camera is near: show only/,
  );
  const [there, back] = film.camera.keys;
  near(t, there.t + there.d, 0.4);
  near(Number(text.match(/to (\d+\.\d) s/)[1]), back.t, 0.4);
});

test('cut by the edge: several words of one stretch are one note', () => {
  const film = nearTo(PLACE, [
    ['database', 880, 500],
    ['storage', 880, 300],
    ['queue', 890, 200],
    ['worker', 890, 400],
  ]);
  const [{ text }, ...more] = cutByEdge(film);
  same(more, []);
  expectText(text, /^"database", "storage", "queue" and 1 more are cut/);
});

test('cut by the edge: what is whole, not there at all, or pale is not told', () => {
  same(
    cutByEdge(
      nearTo(PLACE, [
        ['phone', 300, 300],
        ['far', 1700, 900],
      ]),
    ),
    [],
  );
  same(cutByEdge(nearTo(PLACE, [['database', 880, 500]], { alpha: 0.3 })), []);
});

test('cut by the edge: of a part its box counts, but not of the one that the camera looks into', () => {
  const film = (...names) =>
    build(() => {
      const boxes = names.map((name) => box(name));
      show(row(...boxes));
      say`One two three four five.`;
      say`Now ${() => zoom(boxes[0], 2)}one two three four five six seven eight nine ten.`;
    });
  const [{ text }] = cutByEdge(film('phone', 'server', 'store'));
  expectText(text, /^"server" is cut/);
  same(cutByEdge(film('phone')), []);
});
