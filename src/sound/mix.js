// The narration and the effects under it as one wav at -16 LUFS. Same input, same bytes.

import { writeFileSync } from 'node:fs';
import { duck } from './ducking.js';
import { LEVEL, synth } from './effects.js';
import { limit } from './limiter.js';
import { loudness, truePeak } from './loudness.js';
import { resample } from './resample.js';
import { rested } from './rests.js';
import { schedule } from './schedule.js';
import { RATE, readWav, stereoWav } from './wav.js';

const TARGET_LUFS = -16;
const NEAR_LU = 0.05;
const CEILING_DBTP = -1.5;
const PASSES = 6;
const FADE_OUT_S = 0.3; // at the very end
const SPOKEN = 0.01; // samples above it count as speech
const NO_VOICE_RMS = 0.1; // reference voice level when nobody speaks

const ratio = (db) => 10 ** (db / 20);

/** Adds what of the samples lies inside the track. */
function addTo(track, samples, at, gain = 1) {
  const end = Math.min(samples.length, track.length - at);
  for (let i = Math.max(0, -at); i < end; i++) track[at + i] += samples[i] * gain;
}

function voiceTrack(lines, length) {
  const track = new Float32Array(length);
  lines.forEach((line, i) => {
    if (!line || line.wav === undefined || !Number.isFinite(line.start))
      throw new Error(`lines[${i}] needs { wav, start } with start in seconds`);
    const { samples, rate } = readWav(line.wav);
    const spoken = rested(resample(samples, rate, RATE), line.rests);
    addTo(track, spoken, Math.round(line.start * RATE));
  });
  return track;
}

/** How loud the speech is where there is any; 0 when nobody speaks. */
function speechRms(voice) {
  let energy = 0;
  let count = 0;
  for (let i = 0; i < voice.length; i++) {
    if (Math.abs(voice[i]) <= SPOKEN) continue;
    energy += voice[i] * voice[i];
    count++;
  }
  return count ? Math.sqrt(energy / count) : 0;
}

function effectTrack(events, voiceRms, length) {
  const track = new Float32Array(length);
  for (const { t, kind, gain, variant } of events) {
    const { samples, lead } = synth(kind, variant);
    addTo(track, samples, Math.round(t * RATE) - lead, LEVEL[kind] * voiceRms * gain);
  }
  return track;
}

function fadeOut(samples) {
  const fade = Math.min(Math.round(FADE_OUT_S * RATE), samples.length >> 2);
  for (let i = 0; i < fade; i++)
    samples[samples.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fade);
}

// with no voice the effects keep the level they have beside one
function levelled(bus, hasVoice) {
  const samples = new Float32Array(bus.length);
  let lufs = loudness(bus);
  let peak = -Infinity;
  let gain = hasVoice && Number.isFinite(lufs) ? ratio(TARGET_LUFS - lufs) : 1;
  let ceiling = ratio(CEILING_DBTP) * 0.97;
  for (let pass = 1; pass <= PASSES; pass++) {
    for (let i = 0; i < bus.length; i++) samples[i] = bus[i] * gain;
    limit(samples, ceiling);
    lufs = loudness(samples);
    peak = truePeak(samples);
    const isOff = hasVoice && Number.isFinite(lufs) && Math.abs(lufs - TARGET_LUFS) > NEAR_LU;
    if (peak > CEILING_DBTP) ceiling *= ratio(CEILING_DBTP - peak - 0.05);
    else if (isOff && pass < PASSES) gain *= ratio(TARGET_LUFS - lufs);
    else break;
  }
  return { samples, lufs, peak };
}

/**
 * @param {object} film
 * @param {number} film.duration in seconds
 * @param {{ wav: string | Buffer, start: number, rests?: object[] }[]} [film.lines]
 * @param {{ t: number, kind: string, gain?: number }[]} [film.sounds]
 * @param {string} [film.out] the file to write
 * @returns {object} lufs; peak: in dBTP; fxPeakDb: of the loudest effect, against the narration
 */
export function mix({ duration, lines = [], sounds = [], out } = {}) {
  if (!(Number.isFinite(duration) && duration > 0))
    throw new Error(`duration must be a positive number of seconds, got ${duration}`);
  const length = Math.round(duration * RATE);
  const events = schedule(sounds, duration);
  const voice = voiceTrack(lines, length);
  const spokenRms = speechRms(voice);
  const hasVoice = spokenRms > 0;
  const voiceRms = hasVoice ? spokenRms : NO_VOICE_RMS;
  const effects = effectTrack(events, voiceRms, length);
  if (hasVoice && events.length) duck(effects, voice);

  const bus = voice.map((value, i) => value + effects[i]);
  const effectPeak = effects.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);
  fadeOut(bus);
  const { samples, lufs, peak } = levelled(bus, hasVoice);
  const wav = stereoWav(samples);
  if (out) writeFileSync(out, wav);
  return {
    lufs,
    peak,
    seconds: length / RATE,
    effects: events.length,
    fxPeakDb: effectPeak ? 20 * Math.log10(effectPeak / voiceRms) : -Infinity,
    wav,
  };
}
