// Any rate to the one of the mix.

import { kaiser } from './kaiser.js';

const MOST_PHASES = 1024;
const HALF_TAPS = 38;
const BETA = 7.3;
const CUTOFF = 0.9375; // of the lower Nyquist frequency

const filters = new Map(); // one table for all lines of a film

const divisor = (a, b) => (b ? divisor(b, a % b) : a);

function makeFilter(from, to) {
  const common = divisor(from, to);
  const up = to / common;
  const down = from / common;
  const ratio = Math.min(1, to / from);
  const cutoff = 0.5 * CUTOFF * ratio; // cycles per input sample
  const half = Math.ceil(HALF_TAPS / ratio);
  const taps = 2 * half;
  const phases = Math.min(up, MOST_PHASES);
  const window = kaiser(BETA);
  const table = new Float32Array(phases * taps);
  for (let phase = 0; phase < phases; phase++) {
    const row = phase * taps;
    let sum = 0;
    for (let j = 0; j < taps; j++) {
      const t = j - half + 1 - phase / phases;
      const angle = 2 * Math.PI * cutoff * t;
      const sinc = t === 0 ? 2 * cutoff : (2 * cutoff * Math.sin(angle)) / angle;
      const weight = sinc * window(t / half);
      table[row + j] = weight;
      sum += weight;
    }
    for (let j = 0; j < taps; j++) table[row + j] /= sum;
  }
  return { up, down, half, taps, phases, table };
}

function filterFor(from, to) {
  const key = `${from} ${to}`;
  if (!filters.has(key)) filters.set(key, makeFilter(from, to));
  return filters.get(key);
}

/** The weighted sum of the samples from `first` on, with silence before and after them all. */
function weighted(samples, first, { table, taps }, row) {
  const start = Math.max(0, -first);
  const end = Math.min(taps, samples.length - first);
  let sum = 0;
  for (let j = start; j < end; j++) sum += samples[first + j] * table[row + j];
  return sum;
}

/** By a windowed sinc: flat to 87% of the lower Nyquist frequency, about 75 dB down above it. */
export function resample(samples, from, to) {
  if (from === to) return Float32Array.from(samples);
  const filter = filterFor(from, to);
  const { up, down, half, taps, phases } = filter;
  const out = new Float32Array(Math.floor((samples.length * up) / down));
  for (let i = 0; i < out.length; i++) {
    const at = i * down; // in input samples / up
    let nearest = Math.floor(at / up);
    let phase = Math.round(((at - nearest * up) / up) * phases);
    if (phase === phases) {
      phase = 0;
      nearest++;
    }
    out[i] = weighted(samples, nearest - half + 1, filter, phase * taps);
  }
  return out;
}
