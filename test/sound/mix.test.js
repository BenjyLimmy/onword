// Narration and effects as one wav: at the loudness of speech on the web, as long as the film, the same bytes every time.
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { loudness } from '../../src/sound/loudness.js';
import { mix } from '../../src/sound/mix.js';
import { RATE } from '../../src/sound/wav.js';
import { near, ok, same } from '../support/assert.js';
import { loudnessByFfmpeg } from '../support/ffmpeg-loudness.js';
import { leftChannel, longFilm, rms, soundFolder, speechLike, wavFile } from '../support/sound.js';
import { HEADER_BYTES } from '../support/wav.js';

const LUFS = -16;
const CEILING_DBTP = -1.5;
const FRAME_BYTES = 4; // two channels of 16 bits

const SPEECH = wavFile('speech.wav', speechLike(3));

const expectLength = ({ wav, seconds }, wanted) => {
  same(wav.length, HEADER_BYTES + Math.round(wanted * RATE) * FRAME_BYTES);
  same(seconds, wanted);
};

test('sound: a long film twice gives the same bytes, -16 LUFS, a peak under -1.5 dB, and ffmpeg agrees', () => {
  const film = longFilm();
  const out = path.join(soundFolder, 'long.wav');
  const mixed = mix({ ...film, out });
  const measured = loudnessByFfmpeg(out);

  near(mixed.lufs, LUFS, 0.1);
  ok(mixed.peak <= CEILING_DBTP, `a peak of ${mixed.peak} dBTP`);
  near(measured.lufs, LUFS, 0.15, 'loudness by ffmpeg:');
  ok(measured.peak <= CEILING_DBTP + 0.1, `ffmpeg says ${measured.peak} dBTP`);
  near(loudness(leftChannel(mixed.wav)), measured.lufs, 0.15, 'our meter and that of ffmpeg:');
  ok(mixed.effects < 130, `${mixed.effects} effects are heard`);
  ok(mixed.wav.equals(mix(film).wav), 'the second one differs');
});

test('sound: a line without effects is as loud as speech on the web', () => {
  const mixed = mix({ duration: 4, lines: [{ wav: SPEECH, start: 0.5 }], sounds: [] });

  expectLength(mixed, 4);
  near(mixed.lufs, LUFS, 0.15);
  ok(mixed.peak <= CEILING_DBTP, `a peak of ${mixed.peak} dBTP`);
});

test('sound: a film without lines and effects is silent', () => {
  const mixed = mix({ duration: 2, lines: [], sounds: [] });

  expectLength(mixed, 2);
  ok(mixed.lufs === -Infinity, `${mixed.lufs} LUFS`);
});

test('sound: effects without a voice stay soft and under the ceiling', () => {
  const mixed = mix({
    duration: 2,
    lines: [],
    sounds: [
      { t: 0.5, kind: 'arrive' },
      { t: 1, kind: 'ok' },
    ],
  });

  expectLength(mixed, 2);
  ok(mixed.lufs > -50, `they cannot be heard: ${mixed.lufs} LUFS`);
  ok(mixed.peak <= CEILING_DBTP, `a peak of ${mixed.peak} dBTP`);
});

test('sound: a line in which nobody speaks does no harm', () => {
  const silence = wavFile('silent.wav', new Float32Array(24000));
  const mixed = mix({
    duration: 2,
    lines: [{ wav: silence, start: 0 }],
    sounds: [{ t: 1, kind: 'tick' }],
  });

  expectLength(mixed, 2);
});

test('sound: what lies outside the film is left out, a line that goes past its end is cut', () => {
  const mixed = mix({
    duration: 2,
    lines: [
      { wav: SPEECH, start: 1 },
      { wav: SPEECH, start: -2 },
      { wav: SPEECH, start: 50 },
    ],
    sounds: [
      { t: -3, kind: 'tick' },
      { t: 7, kind: 'tick' },
    ],
  });

  expectLength(mixed, 2);
  near(mixed.lufs, LUFS, 0.2);
});

test('sound: a film fades out at its end', () => {
  const samples = leftChannel(mix({ duration: 3, lines: [{ wav: SPEECH, start: 0 }] }).wav);
  const halfSecondBefore = samples.subarray(samples.length - 24000, samples.length - 20000);
  const atTheEnd = samples.subarray(samples.length - 400);

  ok(Math.abs(samples.at(-1)) < 1e-3, `it ends on ${samples.at(-1)}`);
  ok(rms(halfSecondBefore) > rms(atTheEnd), 'the end is as loud as before');
});

test('sound: a film without a length and a file that is missing are refused', () => {
  const missing = path.join(soundFolder, 'missing.wav');

  assert.throws(() => mix({ duration: 0, lines: [] }), /duration/);
  assert.throws(() => mix({ duration: 1, lines: [{ wav: missing, start: 0 }] }), /ENOENT/);
});

test('sound: an effect is softer while someone speaks', () => {
  const peakWithVoiceAt = (start) =>
    mix({
      duration: 8,
      lines: [{ wav: SPEECH, start }],
      sounds: [{ t: 2, kind: 'leave' }],
    }).fxPeakDb;
  const underVoice = peakWithVoiceAt(0.5);
  const inSilence = peakWithVoiceAt(6.5);
  const softer = inSilence - underVoice;

  ok(underVoice > -9 && underVoice < -7.5, `${underVoice.toFixed(1)} dB beside the voice`);
  ok(softer > 3.5 && softer < 4.5, `${softer.toFixed(2)} dB softer than in silence`);
});
