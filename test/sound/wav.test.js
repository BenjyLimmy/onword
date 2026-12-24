// Reading wav files, and changing their rate.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resample } from '../../src/sound/resample.js';
import { RATE, readWav } from '../../src/sound/wav.js';
import { near, ok, same } from '../support/assert.js';
import { rms, spectrum, speechLike, wavBytes } from '../support/sound.js';

const VOICE_RATE = 24000;

test('wav: files of 16 bits and of floats give back their samples', () => {
  const samples = speechLike(0.5);
  for (const options of [{}, { float: true }]) {
    const read = readWav(wavBytes(samples, options));

    same(read.rate, VOICE_RATE);
    same(read.samples.length, samples.length);
    near(read.samples[1234], samples[1234], 1e-3);
  }
});

test('wav: what is no wav file is refused', () => {
  assert.throws(() => readWav(Buffer.from('nope nope nope nope')), /not a RIFF/);
});

test('resample: twice the rate makes twice the samples', () => {
  const samples = speechLike(0.5);

  same(resample(samples, VOICE_RATE, RATE).length, samples.length * 2);
});

test('resample: a tone of 10 kHz passes, its image above 12 kHz is gone', () => {
  const tone = Float32Array.from(
    { length: VOICE_RATE },
    (_, i) => 0.5 * Math.sin((2 * Math.PI * 10000 * i) / VOICE_RATE),
  );
  const middle = resample(tone, VOICE_RATE, RATE).subarray(4000, 4000 + 16384);
  const energies = spectrum(middle);
  const from14kHz = Math.floor((14000 / (RATE / 2)) * energies.length); // where the image of 10 kHz sits
  const imageDb = 10 * Math.log10(Math.max(...energies) / Math.max(...energies.slice(from14kHz)));
  const gainDb = 20 * Math.log10(rms(middle) / rms(tone));

  ok(imageDb > 65, `the image is only ${imageDb.toFixed(1)} dB down`);
  ok(Math.abs(gainDb) < 0.3, `the tone changes by ${gainDb.toFixed(2)} dB`);
});

test('resample: a constant value stays what it is', () => {
  const constant = resample(new Float32Array(2000).fill(0.25), VOICE_RATE, RATE);

  near(constant[1000], 0.25, 1e-4);
});
