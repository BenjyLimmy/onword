// What would refuse a film that passes with estimated times, when a voice speaks faster or slower than the estimate.
import { estimate } from '../film/index.js';
import { examine } from './examine.js';
import { verdict } from './verdict.js';

/** The voice needs so much of the estimated time for the words of a line: two changes 2.5 s apart come half a second nearer to each other, or further apart. */
const PACES = [
  { share: 0.8, pace: 'faster' },
  { share: 1.2, pace: 'slower' },
];

/** The words of a line as this voice speaks them. */
function spokenAt(share, words, who) {
  const { words: times, duration } = estimate(words, who);
  return {
    words: times.map(([from, to]) => [from * share, to * share]),
    duration: duration * share,
  };
}

/** The same problem has other seconds and lengths at another pace. */
const nameOf = ({ line, what }) => `${line} ${what.replace(/[\d.,]+/g, '')}`;

/**
 * @param made  what film() gives
 * @param film  the same, built with estimated times
 * @returns {{ line, t, what, fix, pace }[]} each once, in the order of the film
 */
export function refusedAtOtherPaces(made, film) {
  const known = new Set(verdict(examine(film)).problems.map(nameOf));
  const found = [];
  for (const { share, pace } of PACES) {
    const spoken = [];
    const other = made.build((who, _text, n, words) => {
      spoken[n] ??= spokenAt(share, words, who);
      return spoken[n];
    });
    for (const problem of verdict(examine(other)).problems) {
      if (known.has(nameOf(problem))) continue;
      known.add(nameOf(problem));
      found.push({ ...problem, pace });
    }
  }
  return found.sort((a, b) => a.line - b.line);
}
