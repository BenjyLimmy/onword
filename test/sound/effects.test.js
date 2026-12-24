// The eight sound effects: short, soft, and with the character that was accepted.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KINDS, synth } from '../../src/sound/effects.js';
import { mix } from '../../src/sound/mix.js';
import { RATE } from '../../src/sound/wav.js';
import { ok, same } from '../support/assert.js';
import { bandDb, centroid, rms, spectrum } from '../support/sound.js';

// The recipes that were accepted by ear, written out a second time: measured against src/sound/effects.js itself, no change of them would be noticed.

const samplesIn = (seconds) => Math.floor(seconds * RATE);

function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** From silence up to 1 in `attack` seconds, then down; after each `decay` seconds a third is left. */
const envelope = (length, attack, decay) =>
  Float64Array.from({ length }, (_, i) => {
    const t = i / RATE;
    return Math.min(t / attack, 1) * Math.exp(-Math.max(t - attack, 0) / decay);
  });

/** A tone that glides from one frequency to another; `overtone` is the share of its octave. */
function tone(fromHz, toHz, seconds, attack, decay, overtone = 0) {
  const length = samplesIn(seconds);
  let phase = 0;
  return envelope(length, attack, decay).map((level, i) => {
    phase += (2 * Math.PI * fromHz * (toHz / fromHz) ** (i / (length - 1))) / RATE;
    return (Math.sin(phase) + overtone * Math.sin(2 * phase)) * level;
  });
}

const peakOf = (samples) => Math.max(...samples.map(Math.abs));

/** The mean of the samples round each one, which takes the high frequencies away. */
const smoothed = (samples, width) =>
  samples.map((_, i) => {
    const first = i - (width >> 1);
    let sum = 0;
    for (let k = first; k < first + width; k++) sum += samples[k] ?? 0;
    return sum / width;
  });

function noise(seconds, decay, width) {
  const random = randomFrom(7);
  const length = samplesIn(seconds);
  const white = Float64Array.from(
    { length },
    () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random()),
  );
  const soft = smoothed(white, width);
  const peak = peakOf(soft);
  const levels = envelope(length, 0.002, decay);
  return soft.map((value, i) => (value / peak) * levels[i]);
}

const scaled = (samples, factor) => samples.map((value) => value * factor);

function delayed(samples, seconds) {
  const silence = samplesIn(seconds);
  const out = new Float64Array(silence + samples.length);
  out.set(samples, silence);
  return out;
}

const together = (...layers) =>
  Float64Array.from({ length: Math.max(...layers.map((layer) => layer.length)) }, (_, i) =>
    layers.reduce((sum, layer) => sum + (layer[i] ?? 0), 0),
  );

const ACCEPTED = {
  arrive: together(tone(230, 120, 0.28, 0.003, 0.055, 0.25), scaled(noise(0.05, 0.01, 9), 0.22)),
  leave: scaled(tone(460, 210, 0.32, 0.02, 0.09, 0.1), 0.75),
  tick: scaled(
    together(tone(784, 784, 0.35, 0.003, 0.07), scaled(tone(1568, 1568, 0.2, 0.003, 0.03), 0.3)),
    0.5,
  ),
  ok: scaled(
    together(tone(523, 523, 0.5, 0.004, 0.12), delayed(tone(784, 784, 0.5, 0.004, 0.14), 0.09)),
    0.6,
  ),
};

test('effects: there are eight kinds', () => {
  same(KINDS.toSorted(), ['arrive', 'count', 'leave', 'no', 'ok', 'send', 'tick', 'write']);
});

test('effects: each is short and soft, with no energy up high', () => {
  for (const kind of KINDS) {
    const { samples } = synth(kind);
    const seconds = samples.length / RATE;
    const energies = spectrum(samples);
    const highDb = bandDb(energies, 6000, 24000);
    const middleHz = centroid(energies);

    ok(seconds > 0.05 && seconds < 0.6, `${kind} lasts ${seconds} s`);
    ok(highDb < -35, `${kind} has energy above 6 kHz: ${highDb.toFixed(1)} dB`);
    ok(middleHz > 120 && middleHz < 1800, `${kind} lies round ${middleHz.toFixed(0)} Hz`);
  }
});

test('effects: an unknown kind is refused with a list of the known ones', () => {
  assert.throws(
    () => mix({ duration: 2, sounds: [{ t: 1, kind: 'boing' }] }),
    /known kinds: no, ok, send, leave, arrive, write, count, tick/,
  );
});

test('effects: the four accepted ones keep their pitch and their shape', () => {
  for (const [kind, accepted] of Object.entries(ACCEPTED)) {
    const { samples } = synth(kind); // with a peak of 1
    const pitch = centroid(spectrum(samples)) / centroid(spectrum(accepted));
    const shapeDb = 20 * Math.log10(rms(samples) / (rms(accepted) / peakOf(accepted)));

    ok(pitch > 0.95 && pitch < 1.05, `${kind} lies at ${pitch.toFixed(3)} times its frequency`);
    ok(Math.abs(shapeDb) < 1, `${kind} is ${shapeDb.toFixed(1)} dB louder beside its peak`);
  }
});
