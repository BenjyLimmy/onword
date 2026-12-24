// The sound of a film as an AAC file, mixed in a thread of its own and kept by content.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { CACHE, ffmpeg, scratch, whole } from '../system/index.js';
import { mix } from './mix.js';

const SOUND = path.join(CACHE, 'sound');
// twice as fast as the default coder, and 9 dB closer to the wav
const AAC = '-c:a aac -aac_coder fast -aac_ms 0 -b:a 192k -fflags +bitexact -flags:a +bitexact';

function keyOf(film) {
  const sum = createHash('sha256').update(JSON.stringify(film));
  for (const file of readdirSync(import.meta.dirname).sort())
    sum.update(readFileSync(path.join(import.meta.dirname, file)));
  return sum.digest('hex').slice(0, 32);
}

function mixedBeside(film) {
  return new Promise((done, fail) => {
    const thread = new Worker(fileURLToPath(import.meta.url), { workerData: { mix: film } });
    thread.once('message', done);
    thread.once('error', fail);
  });
}

/**
 * @param {object} film what `mix` takes, without `out`
 * @returns {Promise<object>} { file, lufs, peak, effects, cached }
 */
export async function track(film) {
  const key = keyOf(film);
  const file = path.join(SOUND, `${key}.m4a`);
  const facts = path.join(SOUND, `${key}.json`);
  if (existsSync(file) && existsSync(facts)) {
    const now = new Date();
    utimesSync(file, now, now);
    utimesSync(facts, now, now);
    return { file, ...JSON.parse(readFileSync(facts, 'utf8')), cached: true };
  }
  const wav = path.join(scratch(), 'mix.wav');
  const measured = await mixedBeside({ ...film, out: wav });
  await whole(facts, (part) => writeFileSync(part, JSON.stringify(measured)));
  await whole(file, (part) => ffmpeg(['-i', wav, ...AAC.split(' '), part]));
  return { file, ...measured, cached: false };
}

if (!isMainThread && workerData?.mix) {
  const { lufs, peak, effects } = mix(workerData.mix);
  parentPort.postMessage({ lufs, peak, effects });
}
