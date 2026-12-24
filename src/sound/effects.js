// The eight effects, made from tones and noise.

import { RATE } from './wav.js';

/** How much each kind matters when several fall together. */
export const PRIORITY = { no: 8, ok: 7, send: 6, leave: 5, arrive: 4, write: 3, count: 2, tick: 1 };

export const KINDS = Object.keys(PRIORITY);

// peaks, against the rms of the narration
export const LEVEL = {
  arrive: 0.99,
  leave: 0.62,
  tick: 0.46,
  ok: 0.72,
  send: 0.7,
  count: 0.35,
  write: 0.3,
  no: 0.62,
};

export const COUNT_STEPS = [1, 1.122462, 1.259921, 1.122462]; // up and back, tock by tock

const samplesIn = (seconds) => Math.floor(seconds * RATE);

function randomFrom(seed) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function envelope(length, attack, decay) {
  return Float64Array.from({ length }, (_, i) => {
    const t = i / RATE;
    return Math.min(t / attack, 1) * Math.exp(-Math.max(t - attack, 0) / decay);
  });
}

/** A tone that glides; `overtone` is the share of its octave. */
function tone(fromHz, toHz, seconds, attack, decay, overtone = 0) {
  const length = samplesIn(seconds);
  const loudness = envelope(length, attack, decay);
  let phase = 0;
  return loudness.map((level, i) => {
    phase += (2 * Math.PI * fromHz * (toHz / fromHz) ** (i / Math.max(length - 1, 1))) / RATE;
    return (Math.sin(phase) + overtone * Math.sin(2 * phase)) * level;
  });
}

function movingAverage(samples, width) {
  const before = width >> 1;
  return samples.map((_, i) => {
    const end = Math.min(samples.length, i + width - before);
    let sum = 0;
    for (let k = Math.max(0, i - before); k < end; k++) sum += samples[k];
    return sum / width;
  });
}

const peakOf = (samples) => samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);

// low-passed by a moving average; a second pass leaves far less above the cutoff
function noise(seed, seconds, decay, width, passes = 1) {
  const random = randomFrom(seed);
  const length = samplesIn(seconds);
  let samples = Float64Array.from(
    { length },
    () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random()),
  );
  for (let pass = 0; pass < passes; pass++) samples = movingAverage(samples, width);
  const peak = peakOf(samples) || 1;
  const loudness = envelope(length, 0.002, decay);
  return samples.map((value, i) => (value / peak) * loudness[i]);
}

const scale = (samples, factor) => samples.map((value) => value * factor);

function delay(samples, seconds) {
  const silence = samplesIn(seconds);
  const out = new Float64Array(silence + samples.length);
  out.set(samples, silence);
  return out;
}

function together(...layers) {
  const out = new Float64Array(Math.max(...layers.map((layer) => layer.length)));
  for (const layer of layers) {
    for (let i = 0; i < layer.length; i++) out[i] += layer[i];
  }
  return out;
}

const RECIPES = {
  arrive: () =>
    together(tone(230, 120, 0.28, 0.003, 0.055, 0.25), scale(noise(11, 0.05, 0.01, 9), 0.22)),
  leave: () => scale(tone(460, 210, 0.32, 0.02, 0.09, 0.1), 0.75),
  tick: () =>
    scale(
      together(tone(784, 784, 0.35, 0.003, 0.07), scale(tone(1568, 1568, 0.2, 0.003, 0.03), 0.3)),
      0.5,
    ),
  ok: () =>
    scale(
      together(tone(523, 523, 0.5, 0.004, 0.12), delay(tone(784, 784, 0.5, 0.004, 0.14), 0.09)),
      0.6,
    ),
  send: () =>
    together(tone(330, 200, 0.22, 0.004, 0.045, 0.2), scale(noise(12, 0.04, 0.008, 9), 0.16)),
  count: (variant) => {
    const step = COUNT_STEPS[variant];
    const body = tone(520 * step, 440 * step, 0.16, 0.002, 0.024, 0.12);
    const knock = tone(780 * step, 780 * step, 0.08, 0.002, 0.012);
    return scale(together(body, scale(knock, 0.15)), 0.8);
  },
  // a stroke on paper: noise, two light taps and a faint wooden body
  write: () =>
    together(
      noise(13, 0.05, 0.014, 20, 2),
      delay(scale(noise(14, 0.04, 0.011, 24, 2), 0.6), 0.045),
      scale(tone(380, 340, 0.08, 0.002, 0.02), 0.2),
    ),
  no: () =>
    together(
      scale(tone(247, 196, 0.3, 0.012, 0.07, 0.12), 0.8),
      delay(scale(tone(196, 147, 0.4, 0.012, 0.09, 0.12), 0.8), 0.11),
    ),
};

export const unknownKind = (kind) =>
  `unknown sound kind ${JSON.stringify(kind)}; known kinds: ${KINDS.join(', ')}`;

function make(kind, variant) {
  const raw = RECIPES[kind](variant);
  const peak = peakOf(raw);
  const samples = Float32Array.from(raw, (value) => value / peak);
  const fade = Math.min(samplesIn(0.01), samples.length);
  for (let i = 0; i < fade; i++) samples[samples.length - 1 - i] *= i / fade;
  const loudest = raw.findIndex((value) => Math.abs(value) === peak);
  return { samples, lead: kind === 'arrive' ? loudest : samplesIn(0.004) };
}

const made = new Map();

/** Samples with a peak of 1, and `lead`: how many of them come before the event. */
export function synth(kind, variant = 0) {
  if (!RECIPES[kind]) throw new Error(unknownKind(kind));
  const key = `${kind}:${variant}`;
  if (!made.has(key)) made.set(key, make(kind, variant));
  return made.get(key);
}
