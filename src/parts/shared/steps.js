// Several changes in one call, one after the other: pic.to({ a: 1 }, { b: 1 }, { d: 4 }).

import { checkSeconds, isOptions, knownSound, LAST, problem } from '../../part/index.js';

/** Any number is taken: with less than 0 the state is there at once. */
const secondsOfAll = (d) =>
  Number.isFinite(d) || checkSeconds(d, '.to(state', 'state') ? d : undefined;

/** A list of seconds has a number for each step. */
function secondsOfEach(d, steps) {
  if (d.length === steps.length && d.every(Number.isFinite)) return d;
  problem(
    `.to() has ${steps.length} ${steps.length === 1 ? 'step' : 'steps'}, and { d: [${d.join(', ')}] } is not a number of seconds for each`,
    `write { d: [${steps.map(() => 0.6).join(', ')}] }, or one number for all of them together`,
  );
  return undefined;
}

/** The seconds that an author gives: one number for all steps together, or one for each. */
export const secondsFor = (d, steps) =>
  Array.isArray(d) ? secondsOfEach(d, steps) : secondsOfAll(d);

/** The sound of each step: one that all of them have, or a list with one for each. A step for which the list has none is heard as it is without { sound }. */
export function soundsFor(sound, steps) {
  if (!Array.isArray(sound)) {
    const one = knownSound(sound);
    return steps.map(() => one);
  }
  if (sound.length > steps.length) {
    problem(
      `.to() has ${steps.length} ${steps.length === 1 ? 'step' : 'steps'}, and { sound: [...] } names ${sound.length} sounds`,
      "write one for each step, false for none: { sound: ['no', false] }; those at the end may be left out",
    );
  }
  return steps.map((_, i) => knownSound(sound[i]));
}

/** When each step begins and how long it takes: in the seconds of each, of all together, or those that the words leave. */
export function timesOf(n, t, seconds, untilNext) {
  if (Array.isArray(seconds)) {
    return seconds.map((d, i) => ({ d, from: seconds.slice(0, i).reduce((sum, s) => sum + s, t) }));
  }
  const share = (seconds ?? untilNext()) / n;
  const d = seconds === undefined ? Math.max(LAST.shortest, share) : share;
  return Array.from({ length: n }, (_, i) => ({ d, from: t + i * d }));
}

/** What was given last to .to() says how, when it is no change itself: { steps, options }. `isStep`: whether it is one. */
export function stepsAndOptions(given, isStep) {
  const steps = given.filter(Boolean);
  if (steps.length < 2 || isStep(steps.at(-1))) return { steps };
  const options = steps.pop();
  return { steps, options };
}

/**
 * Whether an object is a patch of named things and no options: it says of a thing what that is, or
 * null. A thing may be called like an option: then the value decides. `takes`: the names of the options.
 */
export function isPatch(object, takes, isKnown) {
  const isThing = (value) => value === null || isOptions(value);
  const all = Object.entries(object);
  const isOption = ([name, value]) =>
    takes.includes(name) && (name === 'move' ? !isKnown(name) : !isThing(value));
  return !all.some(isOption) && all.some(([, value]) => isThing(value));
}
