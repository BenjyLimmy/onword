// Seconds as a player shows them, and as they are typed.
import { test } from 'node:test';
import { clock, readSeconds } from '../../src/cli/made/clock.js';
import { ok, same } from '../support/assert.js';

test('clock: minutes and seconds to a tenth, with hours when there are any', () => {
  same([0, 6.04, 59.96, 506.4, 3723].map(clock), [
    '0:00.0',
    '0:06.0',
    '1:00.0',
    '8:26.4',
    '1:02:03.0',
  ]);
});

test('clock: 506.4, 8:26.4 and 1:02:03 are seconds, and nothing else is', () => {
  same(['12', '506.4', '.5', '8:26.4', '1:02:03'].map(readSeconds), [12, 506.4, 0.5, 506.4, 3723]);
  for (const word of ['', 'abc', '-1', '8:', '8m', '1e3', '1:2:3:4']) {
    ok(Number.isNaN(readSeconds(word)), `"${word}" is read as ${readSeconds(word)}`);
  }
});
