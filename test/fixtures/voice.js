// A voice without a model, for the tests of the commands. It keeps the contract of docs/voices.md:
//   <lines.json> <out.json> [--cached]
// Every word is a soft tone of the same length. What was spoken is kept beside what the program keeps, as the real voice does.
//   TEST_VOICE_LOG=<file>   gets "(" when it begins to speak and ")" when it has spoken
//   TEST_VOICE_GATE=<file>  it speaks only when this file is there, or after two minutes, when nobody waits for it any more
//   TEST_VOICE_ASKED=<file> gets a copy of what it was asked
//   TEST_VOICE_FAILS=<code> it speaks nothing, prints TEST_VOICE_SAYS as an error and ends with this code
//   TEST_VOICE_ANSWER=<text> it writes this into out.json, whatever was asked
import { createHash } from 'node:crypto';
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { wavBytes } from '../support/wav.js';

const RATE = 24000;
const WORD_S = 0.3;
const PAUSE_S = 0.1;
const LONGEST_WAIT_MS = 120_000;
const TONE_HZ = { narrator: 180, learner: 240 };
const EXIT = { good: 0, missing: 3 };

const store = path.join(process.env.ONWORD_HOME, 'voice');
const cached = process.argv.includes('--cached');
const [linesFile, outFile] = process.argv.filter((word) => word.endsWith('.json'));
const { lines } = JSON.parse(readFileSync(linesFile, 'utf8'));
const {
  TEST_VOICE_LOG: log,
  TEST_VOICE_GATE: gate,
  TEST_VOICE_ASKED: asked,
  TEST_VOICE_FAILS: failsWith,
  TEST_VOICE_SAYS: says,
  TEST_VOICE_ANSWER: answer,
} = process.env;

if (asked) copyFileSync(linesFile, asked);
if (failsWith) {
  console.error(says);
  process.exit(Number(failsWith));
}

/** Loudest in the middle of the word, silent at its ends. */
function tone(hz, t) {
  const swell = Math.sin((Math.PI * t) / WORD_S);
  return 0.3 * swell * Math.sin(2 * Math.PI * hz * t);
}

function spoken({ who, text }) {
  const words = text.split(/\s+/).map((_, i) => {
    const start = i * (WORD_S + PAUSE_S);
    return [start, start + WORD_S];
  });
  const duration = words.length * (WORD_S + PAUSE_S);
  const samples = Float32Array.from({ length: duration * RATE }, (_, i) => {
    const t = (i / RATE) % (WORD_S + PAUSE_S);
    return t < WORD_S ? tone(TONE_HZ[who], t) : 0;
  });
  return { samples, line: { duration, words, takes: 1, faults: [] } };
}

function fileOf({ who, text }) {
  const key = createHash('sha256').update(`${who} ${text}`).digest('hex').slice(0, 16);
  return path.join(store, `${key}.wav`);
}

async function speak(missing) {
  if (log) appendFileSync(log, '(');
  const until = performance.now() + LONGEST_WAIT_MS;
  while (gate && !existsSync(gate) && performance.now() < until) await sleep(20);
  mkdirSync(store, { recursive: true });
  for (const line of missing) {
    writeFileSync(fileOf(line), wavBytes(spoken(line).samples, { rate: RATE }));
  }
  if (log) appendFileSync(log, ')');
}

const missing = lines.filter((line) => !existsSync(fileOf(line)));
if (missing.length && !cached) await speak(missing);
const isThere = (line) => !cached || !missing.includes(line);
const result = {
  lines: lines.map((line) => (isThere(line) ? { wav: fileOf(line), ...spoken(line).line } : null)),
  guessed: [],
  spoken: cached ? 0 : missing.length,
  rounds: missing.length && !cached ? 1 : 0,
  waited: 0,
};
writeFileSync(outFile, answer ?? JSON.stringify(result));
process.exitCode = missing.length && cached ? EXIT.missing : EXIT.good;
