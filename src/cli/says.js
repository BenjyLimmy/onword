// --says 98-101, or 13,19: sentences by their numbers, as `check`, `look --words` and `look --strips` tell them. A rest that is added moves the seconds of all that follows, and no number.
import { subtitles } from '../render/index.js';
import { Stop } from '../system/index.js';

/** What is told when seconds are given beside it. */
export const SAYS_ALONE = '--says names sentences: give no seconds with it, and no --words';

/** What a sentence begins with sets out a little before its first word. */
const BEFORE_S = 0.4;

/** The sentences of a film that is open, as those of an mp4 are found in its subtitles. */
export const saidIn = (film) => subtitles(film.lines).map((one, i) => ({ n: i + 1, ...one }));

/**
 * @param {string} says as it is typed
 * @param {{ n: number, from: number, to: number, text: string }[]} said all sentences of the film
 * @returns {object[][]} of each number, or of each pair of them, its sentences
 */
export function readSays(says, said) {
  if (!said.length) throw new Stop('nobody speaks in this film, so --says finds no sentence');
  return says.split(',').map((part) => {
    const [, first, last = first] = /^\s*(\d+)(?:-(\d+))?\s*$/.exec(part) ?? [];
    if (first >= 1 && Number(last) >= Number(first) && last <= said.length) {
      return said.slice(first - 1, last);
    }
    throw new Stop(
      `--says ${says}: give the numbers of sentences, 98-101 or 13,19; the film has ${said.length}`,
    );
  });
}

/** What the pictures of these sentences are called: the next look at the same ones replaces them, also when they are at other seconds by then. */
export const nameOfSays = (says) => `says-${says.replaceAll(' ', '')}`;

/** Each as a stretch: from a little before its first word to the first word that follows. */
export const stretchesOfSays = (says, said, duration) =>
  readSays(says, said).map((own) => ({
    from: Math.max(0, own[0].from - BEFORE_S),
    to: said[own.at(-1).n]?.from ?? duration,
    first: own[0].n,
    last: own.at(-1).n,
  }));
