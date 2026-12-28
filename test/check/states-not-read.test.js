// A state that a drawing was given and never reads.
import { test } from 'node:test';
import { custom, say, show } from 'onword';
import { statesNotRead } from '../../src/check/states-not-read.js';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

/** Machines in a row. `most` was an option once: now it falls among the states, and nobody reads it. */
const left = ({ count, name = 'what is left', ...start } = {}, how = {}) =>
  custom({
    ...{ w: 600, h: 300, name, state: { red: 0, count, ...start } },
    draw(pen, s) {
      for (let i = 0; i < s.count; i++) pen.circle(60 + 90 * i, 100, 40, { fill: 'blue' });
      if (s.red > 0) pen.text('gone', 300, 250, { alpha: s.red, fill: s.tone ?? 'ink' });
    },
    ...how,
  });

const notesOf = (make, then = () => {}) =>
  statesNotRead(
    build(() => {
      const pics = [make()].flat();
      for (const pic of pics) {
        show(pic);
        say`One two ${() => then(pic)}three four five six.`;
      }
    }),
  ).map(({ text }) => text);

test('states: one that was given with a value and is never read is told, with the value', () => {
  const [text, ...more] = notesOf(() => left({ count: 3, most: 12, by: 'zone' }));
  same(more, []);
  expectText(
    text,
    /^.*"what is left" was given \{ most: 12, by: 'zone' \}, and draw\(pen, s\) never reads them: /,
  );
});

test('states: nothing is told of those that are read, now or in one case, nor of one that says nothing yet', () => {
  same(
    notesOf(
      () => left({ count: 3, tone: 'red', most: 0, by: null }),
      (pic) => pic.to({ red: 1 }),
    ),
    [],
  );
  // tone counts only when something is gone, which happens in the second picture alone
  const two = () => [
    left({ count: 3, tone: 'red' }),
    left({ count: 2, tone: 'red', red: 1, name: 'the other' }),
  ];
  same(notesOf(two), []);
});

test('states: a drawing that takes all states at once, gives one to a place or ends with one has read it', () => {
  const pic = (state, how) => () =>
    custom({
      ...{ w: 600, h: 300, state },
      draw: (pen) => pen.circle(90, 90, 40, { fill: 'blue' }),
      ...how,
    });
  const spread = (pen, s) => pen.text(JSON.stringify({ ...s }).length > 2 ? 'a' : 'b', 90, 90);
  same(notesOf(pic({ most: 12 }, { draw: spread })), []);
  same(notesOf(pic({ far: 12 }, { places: { end: (s) => [100 + s.far, 90] } })), []);
  same(notesOf(pic({ alive: 1 }, { ends: { alive: 0 } })), []);
  same(notesOf(pic({ most: 12 })).length, 1);
});
