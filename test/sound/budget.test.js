// How long the sound of a film takes to mix, in processor time. Run by itself: `node test/run.js budget`.
import path from 'node:path';
import { test } from 'node:test';
import { mix } from '../../src/sound/mix.js';
import { ok } from '../support/assert.js';
import { leastMs } from '../support/processor-time.js';
import { longFilm, soundFolder } from '../support/sound.js';

test('budget: the sound of a film of 2.5 minutes is mixed in under 3 s', (t) => {
  const film = longFilm();
  const ms = leastMs(2, () => mix({ ...film, out: path.join(soundFolder, 'long.wav') }));
  t.diagnostic(`mixed in ${ms.toFixed(0)} ms`);
  ok(ms < 3000, `mixed in ${ms.toFixed(0)} ms`);
});
