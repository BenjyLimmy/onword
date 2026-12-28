// What a voice has written, checked, and completed where a simple voice leaves something out.
import { existsSync, readFileSync } from 'node:fs';
import { lineText } from '../problems.js';
import { DOCS } from './speaker.js';

/** What may be missing in the answer. `rounds` stays out: then nobody claims to know how often it spoke. */
export const NOTHING_ELSE = {
  guessed: [],
  ways: [],
  refused: [],
  missing: [],
  spoken: 0,
  waited: 0,
};
const LINE = { faults: [], takes: 1, flat: [], spelled: {}, pitch: null };

const isTime = (time) => Number.isFinite(time) && time >= 0;
const isWordTime = (word) =>
  Array.isArray(word) && isTime(word[0]) && isTime(word[1]) && word[0] <= word[1];

/** What is wrong with a spoken line, in words; nothing when it can be used. */
function wrongIn(spoken, text) {
  if (typeof spoken.wav !== 'string' || !existsSync(spoken.wav)) {
    return `its wav is not there: ${spoken.wav}`;
  }
  if (!(isTime(spoken.duration) && spoken.duration > 0)) return 'it has no duration in seconds';
  const { words } = spoken;
  const count = text.split(/\s+/).length;
  if (words?.length !== count) return `it has times for ${words?.length ?? 0} words, not ${count}`;
  const at = words.findIndex((word) => !isWordTime(word));
  if (at >= 0) return `the times of its word ${at + 1} are not [from, to]`;
  if (words.some(([from], i) => i > 0 && from < words[i - 1][0]))
    return 'its words go back in time';
  return '';
}

/**
 * @param {string} file what the voice has written
 * @param {{ name: string }} speaker
 * @param {object} asked { lines, terms, isCached }: only a voice that must not speak may leave a line out
 * @returns {object} as `speak` gives it
 */
export function readAnswer(file, { name }, { lines, terms, isCached }) {
  const refuse = (what) => {
    throw new Error(`the voice "${name}" does not answer as it should: ${what}\nsee ${DOCS}`);
  };
  let answer;
  try {
    answer = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    return refuse(error.message);
  }
  const { script = lines } = answer;
  if (answer.lines?.length !== script.length) {
    return refuse(`${answer.lines?.length ?? 'no'} lines came back for ${script.length}`);
  }
  const mayLeaveOut = isCached || answer.refused?.length;
  const spokenLines = answer.lines.map((spoken, i) => {
    const { who, text, line } = script[i];
    if (!spoken)
      return mayLeaveOut ? null : refuse(`line ${lineText(line)} of the film is not spoken`);
    const wrong = wrongIn(spoken, text);
    if (wrong) refuse(`line ${lineText(line)} of the film: ${wrong}`);
    return { who, text, ...LINE, ...spoken };
  });
  return { ...NOTHING_ELSE, terms, ...answer, script, lines: spokenLines };
}
