// Hands the lines of a film to the voice, which gives back a wav and the word times of each.
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { run, Stop, scratch } from '../system/index.js';
import { NOTHING_ELSE, readAnswer } from './answer.js';
import { soundsLikeStatement } from './report.js';
import { chooseSpeaker } from './speaker.js';

const EXIT = { good: 0, faults: 2, missing: 3, replaced: 4 };
const WRITTEN = [EXIT.good, EXIT.faults, EXIT.missing];

let calls = 0;

/** What a voice is given of a film. */
export const plain = ({ lines, terms = {} }) => ({
  terms,
  lines: lines.map(({ who, text, line }) => ({ who, text, line: line && Math.floor(line) })),
});

const runVoice = ([program, words], say) =>
  run(program, words, { heard: say }).catch((error) => ({
    code: null,
    out: '',
    err: error.message,
    notInstalled: true,
  }));

/**
 * What a line comes back as: { who, text, wav, duration, words: [[from, to]], takes, faults, flat },
 * or null when it is not spoken yet. A fault is [word, what is wrong, in how many takes]; flat: the
 * questions in it that sound like a statement. They refuse nothing, so they are told here, as soon
 * as every line is there, also when all was spoken before.
 *
 * @param {{ who: string, text: string, line?: number }[]} lines
 * @param {object} [terms] how the film wants words to be said
 * @param {object} [options]
 * @param {object} [options.speaker] from chooseSpeaker
 * @param {boolean} [options.cached] take what is there, speak nothing
 * @param {(line: string) => void} [options.say] gets the progress
 * @param {{ film: string, kind: 'voice' | 'make', again: string[] }} [options.job]
 *   film: its file; when it changes while the job waits, the command `again` reads its lines anew.
 *   A "voice" that waits ends when a newer job for the same film comes
 * @returns {Promise<{ lines: object[], script: object[], terms: object, guessed: object[],
 *   ways: object[], refused: object[], missing: string[], spoken: number, rounds?: number,
 *   waited: number }>} script and terms: what was spoken, which is the film as it is now when it was
 *   read again; missing: models that are not on this computer yet
 */
export async function speak(lines, terms = {}, options = {}) {
  const { speaker = chooseSpeaker(), cached: isCached = false, say, job } = options;
  if (!lines.length) return { ...NOTHING_ELSE, lines: [], rounds: 0 };
  calls++;
  const name = path.join(scratch(), `voice-${calls}`);
  const files = [`${name}.json`, `${name}.out.json`];
  const asked = plain({ lines, terms });
  if (!isCached && job) Object.assign(asked, job, { since: performance.timeOrigin / 1000 });
  writeFileSync(files[0], JSON.stringify(asked));

  const ended = await runVoice(speaker.call(files, isCached), say);
  if (ended.code === EXIT.replaced) {
    throw new Stop(
      'nothing was spoken here: a newer job for this film has its place in the queue, read what that one says',
      4,
    );
  }
  if (!WRITTEN.includes(ended.code) || !existsSync(files[1])) throw speaker.failure(ended);
  const answer = readAnswer(files[1], speaker, { lines, terms, isCached });
  if (!answer.lines.includes(null)) {
    for (const told of soundsLikeStatement(answer)) (say ?? console.log)(told);
  }
  return answer;
}
