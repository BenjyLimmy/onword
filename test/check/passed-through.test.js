// Words that a drawing shows only on the way from one of its states to another.
import { test } from 'node:test';
import { box, custom, say, show, value } from 'onword';
import { passedThrough } from '../../src/check/passed-through.js';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

const WORDS = ['UPLOADED', 'PROCESSING', 'FAILED', 'READY'];

/** A row that has its state as a place in a list of words, and how often it was tried. */
const rowOf = (is, tries = 0, steps = []) =>
  custom({
    steps,
    w: 900,
    h: 200,
    name: 'the row',
    state: { is, tries, run: 0 },
    draw(pen, s) {
      pen.text(WORDS[Math.round(s.is)], 40, 120, { size: 60 });
      pen.text(String(Math.round(s.tries)), 700, 120, { size: 60 });
      if (s.run > 0.3 && s.run < 0.8) pen.text('on its way', 40, 190, { size: 50 });
    },
  });

const notesOn = (is, tries, change, steps) =>
  passedThrough(
    build(() => {
      const row = rowOf(is, tries, steps);
      show(row);
      say`At first it is like this. ${() => change(row)}And then somebody makes it begin again.`;
    }),
  ).map(({ text }) => text);

test('passed: the word between two others is told, with where it came from, the counts beside it and the repair', () => {
  const [found, ...more] = notesOn(2, 5, (row) => row.to({ is: 0, tries: 0 }));
  expectText(
    found,
    /^"PROCESSING" stands in "the row" for \d\.\d s on the way from "FAILED" to "UP/,
  );
  expectText(found, /, and so do 4, 3, 2, 1: it is never so there/);
  expectText(found, /\.jump\(\{ is: 0, tries: 0 \}\)/);
  expectText(found, /steps: \['is', 'tries'\]/);
  same(more, []);
});

test('passed: with .jump() no word is passed, nor from one word to the next', () => {
  same(
    notesOn(2, 5, (row) => row.jump({ is: 0, tries: 0 })),
    [],
  );
  same(
    notesOn(1, 0, (row) => row.to({ is: 2 })),
    [],
  );
});

test('passed: a number that is named in steps passes no word and no count', () => {
  const again = (row) => row.to({ is: 0, tries: 0 });
  same(notesOn(2, 5, again, ['is', 'tries']), []);
  const [found, ...more] = notesOn(2, 5, again, ['tries']);
  expectText(found, /^"PROCESSING" stands/);
  expectText(found, /steps: \['is'\]/);
  same(more, []);
});

test('passed: a count that runs, a drawing that goes through its phases, and words that stand long enough are no fault', () => {
  same(
    notesOn(0, 0, (row) => row.to({ tries: 8 })),
    [],
  );
  same(
    notesOn(0, 0, (row) => row.to({ run: 1 })),
    [],
  );
  same(
    notesOn(0, 0, (row) => row.to({ is: 2 }, { d: 5, even: true })),
    [],
  );
});

test('passed: a value() that chooses the word is seen too', () => {
  const film = build(() => {
    const is = value(3);
    const sign = custom({
      w: 900,
      h: 200,
      name: 'the sign',
      draw(pen) {
        pen.text(WORDS[Math.round(is.now)], 40, 120, { size: 60 });
      },
    });
    show(sign, box('a'));
    say`At first it is like this. ${() => is.to(1, { d: 1 })}And then somebody changes it.`;
  });
  const [found, ...more] = passedThrough(film);
  expectText(found.text, /^"FAILED" stands in "the sign" .* from "READY" to "PROCESSING"/);
  ok(!/steps/.test(found.text), 'a value is no state that could be named there');
  same(more, []);
});
