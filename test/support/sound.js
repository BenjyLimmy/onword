// Makes sounds to test with, and measures what comes out.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { KINDS } from '../../src/sound/effects.js';
import { RATE } from '../../src/sound/wav.js';
import { HEADER_BYTES, wavBytes } from './wav.js';

export { wavBytes };

/** A folder for the wav files of one test file. */
export const soundFolder = mkdtempSync(path.join(tmpdir(), 'onword sound '));
process.on('exit', () => rmSync(soundFolder, { recursive: true, force: true }));

/** Writes a wav file and gives its path. */
export function wavFile(name, samples) {
  const file = path.join(soundFolder, name);
  writeFileSync(file, wavBytes(samples));
  return file;
}

/** A hum of 200 and 600 Hz that swells four times a second, as syllables do. */
export function speechLike(seconds, rate = 24000, loudest = 0.3) {
  const wave = (hz, t) => Math.sin(2 * Math.PI * hz * t);
  return Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => {
    const t = i / rate;
    return loudest * (0.5 + 0.5 * wave(4, t)) * (wave(200, t) + 0.5 * wave(600, t));
  });
}

/** A film of 150 s: a line of 4.4 s every 5 s, and more sounds than anyone could want. */
export function longFilm() {
  const wav = wavFile('line.wav', speechLike(4.4));
  const seriesOf = (count, soundAt) => Array.from({ length: count }, (_, i) => soundAt(i));
  const allKinds = seriesOf(60, (i) => ({
    t: 1 + i * 2.3,
    kind: KINDS[(i * 3) % KINDS.length],
    gain: i % 5 === 0 ? 0.6 : 1,
  }));
  const waveOverCells = seriesOf(100, (i) => ({ t: 70 + i * 0.012, kind: 'arrive' }));
  const counter = seriesOf(30, (i) => ({ t: 100 + i * 0.07, kind: 'count' }));
  return {
    duration: 150,
    lines: seriesOf(29, (i) => ({ wav, start: 1 + i * 5 })),
    sounds: [...allKinds, ...waveOverCells, ...counter],
  };
}

const WINDOW = 16384;

/** The energy at each of the WINDOW / 2 frequencies up to half of RATE. */
export function spectrum(samples) {
  const real = new Float64Array(WINDOW);
  const imaginary = new Float64Array(WINDOW);
  real.set(samples.subarray(0, WINDOW));
  fourierTransform(real, imaginary);
  return Array.from({ length: WINDOW / 2 }, (_, i) => real[i] ** 2 + imaginary[i] ** 2);
}

/** Radix 2, in place. */
function fourierTransform(real, imaginary) {
  const size = real.length;
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [real[j], real[i]];
      [imaginary[i], imaginary[j]] = [imaginary[j], imaginary[i]];
    }
  }
  for (let length = 2; length <= size; length *= 2) {
    const angle = (-2 * Math.PI) / length;
    for (let start = 0; start < size; start += length)
      for (let i = 0; i < length / 2; i++) {
        const [cos, sin] = [Math.cos(angle * i), Math.sin(angle * i)];
        const low = start + i;
        const high = low + length / 2;
        const re = real[high] * cos - imaginary[high] * sin;
        const im = real[high] * sin + imaginary[high] * cos;
        real[high] = real[low] - re;
        imaginary[high] = imaginary[low] - im;
        real[low] += re;
        imaginary[low] += im;
      }
  }
}

const sumOf = (values) => values.reduce((sum, value) => sum + value, 0);

/** The frequency in Hz round which the energy lies. */
export const centroid = (energies) =>
  (sumOf(energies.map((energy, i) => energy * i)) / sumOf(energies)) * (RATE / WINDOW);

/** How much of the energy lies between two frequencies, in dB below all of it. */
export function bandDb(energies, fromHz, toHz) {
  const [first, end] = [fromHz, toHz].map((hz) => Math.floor((hz * WINDOW) / RATE));
  return 10 * Math.log10(sumOf(energies.slice(first, end)) / sumOf(energies) + 1e-20);
}

export const rms = (samples) =>
  Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);

/** The left channel of a mix, from -1 to 1. */
export function leftChannel(wav) {
  const frames = (wav.length - HEADER_BYTES) / 4;
  return Float32Array.from(
    { length: frames },
    (_, i) => wav.readInt16LE(HEADER_BYTES + i * 4) / 32768,
  );
}
