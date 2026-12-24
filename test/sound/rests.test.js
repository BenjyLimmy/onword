// Longer rests between the words of a line.
import { test } from 'node:test';
import { quietest, rested } from '../../src/sound/rests.js';
import { RATE } from '../../src/sound/wav.js';
import { near, ok, same } from '../support/assert.js';

/** Two seconds of a tone, silent from 0.9 to 1.1 s. */
const VOICE = Float32Array.from({ length: 2 * RATE }, (_, i) => {
  const t = i / RATE;
  return t < 0.9 || t > 1.1 ? Math.sin(i / 9) * 0.3 : 0;
});

const energyOf = (samples) => samples.reduce((sum, value) => sum + value * value, 0);

test('sound: the quietest place between two words is found', () => {
  const { at, level } = quietest(VOICE, 0.9, 1.1);
  const t = at / RATE;

  ok(t > 0.9 && t < 1.1, `it lies at ${t} s`);
  ok(level < 1e-6, `it is not silent: ${level}`);
});

test('sound: a line rests longer in its own silence, and nothing of the voice is lost', () => {
  const longer = rested(VOICE, [{ from: 0.9, to: 1.1, add: 0.5 }]);

  same(longer.length, VOICE.length + 0.5 * RATE);
  near(energyOf(longer), energyOf(VOICE), 1);
  near(longer[1.8 * RATE], VOICE[1.3 * RATE], 1e-6, 'what follows comes 0.5 s later:');
});

test('sound: a line without a rest stays what it is', () => {
  ok(rested(VOICE) === VOICE, 'it is a copy');
});
