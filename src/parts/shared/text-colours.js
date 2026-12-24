// Which stretches of a text have a colour, and the text as runs of one colour for the pen.

import { clamp } from '../../part/index.js';
import { remember } from './remember.js';
import { escaped } from './text-rows.js';

const patternCache = new WeakMap();

/** Where the words lie that the film gave a colour: [{ from, to, hue }]. */
export function tintedRanges(tints, s) {
  if (!tints.size || !s) return [];
  const { pattern, found } = remember(patternCache, tints, () => {
    const words = [...tints.keys()].sort((a, b) => b.length - a.length).map(escaped);
    return {
      pattern: new RegExp(`(?<![\\p{L}\\p{N}_])(${words.join('|')})(?![\\p{L}\\p{N}_])`, 'gu'),
      found: new Map(),
    };
  });
  return remember(found, s, () =>
    [...s.matchAll(pattern)].map((m) => ({
      from: m.index,
      to: m.index + m[0].length,
      hue: tints.get(m[0]),
    })),
  );
}

/** The colour of words with this `as`: a hue, nothing, or [hue, hue, share] on the way between two. */
export function inkOf(as, plain = 'ink') {
  if (Array.isArray(as)) return [inkOf(as[0], plain), inkOf(as[1], plain), as[2]];
  return as ? `${as}.ink` : plain;
}

export function softOf(as, plain = 'surface') {
  if (Array.isArray(as)) return [softOf(as[0], plain), softOf(as[1], plain), as[2]];
  return as ? `${as}.soft` : plain;
}

export const hasColour = (as) => (Array.isArray(as) ? hasColour(as[0]) || hasColour(as[1]) : !!as);

const paleness = (s) => Math.max(s.out, s.off);
/** How much paler a piece of a text is than the text, which is out as one: 0 to 1. */
const palerThan = (whole, s) => clamp((paleness(s) - paleness(whole)) / (1 - paleness(whole) || 1));

/** Whether a piece has a colour of its own, or is out, off or a ghost where the text is not. */
export const looksDifferent = (s, whole) => hasColour(s.as) || palerThan(whole, s) > 0;
export function inkOfPiece(s, whole, plain = 'ink') {
  const ink = hasColour(s.as) ? inkOf(s.as, plain) : plain;
  const pale = palerThan(whole, s);
  if (!pale) return ink;
  return pale < 1 ? [ink, 'faint', pale] : 'faint';
}

/** The colour at a letter; a later range lies over an earlier one. */
export const fillAt = (ranges, at, plain) =>
  ranges.findLast((r) => at >= r.from && at < r.to)?.ink ?? plain;

const sameInk = (a, b) =>
  a === b ||
  (Array.isArray(a) &&
    Array.isArray(b) &&
    a.length === b.length &&
    a.every((v, i) => sameInk(v, b[i])));

/** [[text, colour], ...]: a text cut where its colour changes. */
export function colourRuns(text, colour) {
  const runs = [];
  let from = 0;
  let now = colour(0);
  for (let k = 1; k < text.length; k++) {
    const next = colour(k);
    if (sameInk(next, now)) continue;
    runs.push([text.slice(from, k), now]);
    from = k;
    now = next;
  }
  if (text.length) runs.push([text.slice(from), now]);
  return runs;
}
