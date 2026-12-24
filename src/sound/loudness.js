// Loudness after BS.1770-4, and true peak.

import { kaiser } from './kaiser.js';
import { RATE } from './wav.js';

const SHELF = {
  b: [1.53512485958697, -2.69169618940638, 1.19839281085285],
  a: [-1.69065929318241, 0.73248077421585],
};
const HIGH_PASS = { b: [1, -2, 1], a: [-1.99004745483398, 0.99007225036621] };
const BLOCK = Math.round(0.4 * RATE);
const HOP = Math.round(0.1 * RATE);
const SILENCE_LUFS = -70;
const GATE_LU = 10; // blocks so far below the average do not count

function filtered(samples, { b: [b0, b1, b2], a: [a1, a2] }) {
  const out = new Float64Array(samples.length);
  let z1 = 0;
  let z2 = 0;
  for (let i = 0; i < samples.length; i++) {
    const value = samples[i];
    const next = b0 * value + z1;
    z1 = b1 * value - a1 * next + z2;
    z2 = b2 * value - a2 * next;
    out[i] = next;
  }
  return out;
}

const mean = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;
const lufs = (power) => -0.691 + 10 * Math.log10(power);

/** Integrated loudness in LUFS of a signal played on two channels; -Infinity when silent. */
export function loudness(samples) {
  const weighted = filtered(filtered(samples, SHELF), HIGH_PASS);
  const energy = new Float64Array(weighted.length + 1);
  for (let i = 0; i < weighted.length; i++) energy[i + 1] = energy[i] + weighted[i] * weighted[i];
  const blocks = [];
  for (let start = 0; start + BLOCK <= weighted.length; start += HOP)
    blocks.push((2 * (energy[start + BLOCK] - energy[start])) / BLOCK); // two identical channels
  const audible = blocks.filter((power) => lufs(power) > SILENCE_LUFS);
  if (!audible.length) return -Infinity;
  const gate = lufs(mean(audible)) - GATE_LU;
  const counted = audible.filter((power) => lufs(power) > gate);
  return counted.length ? lufs(mean(counted)) : -Infinity;
}

const OVERSAMPLING = 4;
const HALF_TAPS = 12;

/** For each of the places between two samples the weights of the samples around it. */
const BETWEEN = [1, 2, 3].map((place) => {
  const window = kaiser(8);
  return Float64Array.from({ length: 2 * HALF_TAPS }, (_, j) => {
    const distance = j - HALF_TAPS + 1 - place / OVERSAMPLING;
    const angle = Math.PI * distance;
    return (Math.sin(angle) / angle) * window(distance / HALF_TAPS);
  });
});

function valueBetween(samples, i, weights) {
  const first = i - HALF_TAPS + 1;
  const start = Math.max(0, -first);
  const end = Math.min(weights.length, samples.length - first);
  let sum = 0;
  for (let j = start; j < end; j++) sum += samples[first + j] * weights[j];
  return sum;
}

/** True peak in dBTP. */
export function truePeak(samples) {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  if (peak === 0) return -Infinity;
  const near = peak * 0.7; // what lies between samples is at most about 3 dB above them
  const last = samples.length - 1;
  for (let i = 0; i < samples.length; i++) {
    const isLow = Math.abs(samples[i]) < near && Math.abs(samples[Math.min(i + 1, last)]) < near;
    if (isLow) continue;
    for (const weights of BETWEEN)
      peak = Math.max(peak, Math.abs(valueBetween(samples, i, weights)));
  }
  return 20 * Math.log10(peak);
}
