// What look prints beside its frames: the values of a film and the states of its drawings.
import { test } from 'node:test';
import { custom, say, show, value } from 'onword';
import { numbersAt } from '../../src/check/index.js';
import { reportNumbers } from '../../src/cli/report.js';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

test('numbers: every value and every state of a drawing is told at each second, those that change first', () => {
  const film = build(() => {
    const still = value(20);
    const k = value(3);
    const state = { turn: 0, twice: () => k.now * 2 };
    const wheel = custom({
      w: 500,
      h: 400,
      name: 'wheel',
      state,
      draw: (pen) => pen.circle(9, 9, 9),
    });
    show(wheel);
    say`One ${() => {
      k.to(12);
      wheel.to({ turn: 2 });
      still.set(20);
    }}two three four five six.`;
  });
  const times = [0.1, film.duration];
  const rows = numbersAt(film, times);
  same(
    rows.map(({ of, name, texts }) => [of, name, ...texts]),
    [
      ['value', undefined, '20', '20'],
      ['value', undefined, '3', '12'],
      ['wheel', 'turn', '0', '2'],
      ['wheel', 'twice', '6', '24'],
    ],
  );

  const printed = [];
  const source = [];
  source[rows[0].line - 1] = 'const still = value(20);';
  source[rows[1].line - 1] = 'const k = value(3);';
  reportNumbers(rows, times, source.join('\n'), (line) => printed.push(line));
  expectText(printed[0], /^at s +0\.10 +\d+\.\d\d$/);
  expectText(printed[1], /k +3 +12$/);
  expectText(printed[2], /wheel: turn +0 +2$/);
  expectText(printed.at(-1), /still +20 +20$/);
});

test('numbers: a film without a value and without a drawing has none to print', () => {
  const film = build(() => {
    say`One two three.`;
  });
  const printed = [];
  reportNumbers(numbersAt(film, [1]), [1], '', (line) => printed.push(line));
  ok(!printed.length, printed.join('\n'));
});
