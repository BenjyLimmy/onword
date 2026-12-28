// Whether so many effects are heard that none of them says anything.

const MOST_A_MINUTE = 5;
const APART_S = 1; // two that belong to different words
/** A short film may have a few more close together. */
const FEW = 5;

/** Of two effects that come together: they belong to one word, or to one change between the lines. */
const isOneEvent = (a, b) => a.cue !== undefined && a.cue === b.cue;

/**
 * @param {{ t: number, kind: string, cue?: number }[]} heard what `schedule` gives; cue: at which it was asked for
 * @param {number} duration of the film, in seconds
 * @returns {{ aMinute: number | null, close: [number, number][] }} aMinute: how many, when these are too many; close: the seconds of those that follow another one within a second and are not of its word
 */
export function tooMany(heard, duration) {
  const aMinute = heard.length / (duration / 60);
  const isMany = heard.length > FEW && aMinute > MOST_A_MINUTE;
  const close = heard
    .slice(1)
    .map((sound, i) => [heard[i], sound])
    .filter(([a, b]) => b.t - a.t < APART_S && !isOneEvent(a, b))
    .map(([a, b]) => [a.t, b.t]);
  return { aMinute: isMany ? aMinute : null, close };
}
