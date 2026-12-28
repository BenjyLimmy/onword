// The states of a drawing: numbers glide, words and what is named as a step turn over.
import { LAST, problem } from '../../part/index.js';
import { near, quote } from '../../problems.js';

export const isFollowed = (v) => v?.isValue || typeof v === 'function';

/** Nothing lies between two of them. */
const isWord = (v) =>
  Array.isArray(v)
    ? v.some((one) => typeof one !== 'number')
    : ['string', 'boolean'].includes(typeof v);

/** { name: [kind, first value] } of what an author wrote as state. `steps`: the names of numbers that turn over as words do. */
export function statesOf(state, steps, title) {
  const names = Object.keys(state);
  for (const name of steps) {
    if (!names.includes(name))
      problem(
        `${title} has no state ${quote(name)} that could be a step`,
        names.length ? `it has ${near(String(name), names).map(quote).join(', ')}` : 'give it one',
      );
    else if (isFollowed(state[name]))
      problem(
        `the state ${quote(name)} of ${title} is named in steps and follows a value, which goes through all that lies between`,
        `begin it as a number, state: { ${name}: 0 }, and change it with .to({ ${name}: 5 })`,
      );
  }
  const kindOf = (name, value) => {
    if (isFollowed(value)) return 'number';
    if (isWord(value) || steps.includes(name)) return 'step';
    return Array.isArray(value) ? 'numbers' : 'number';
  };
  return Object.fromEntries(
    Object.entries(state).map(([name, value]) => [
      name,
      [kindOf(name, value), isFollowed(value) ? 0 : value],
    ]),
  );
}

/** The patch without the words for a state that began as a number: there is no way from 0 to 'FAILED'. */
export function fitting(node, patch) {
  const good = {};
  for (const [name, value] of Object.entries(patch ?? {})) {
    if (node.def.states.includes(name) && node.kinds[name] !== 'step' && isWord(value))
      problem(
        `the state ${quote(name)} of ${node.title} began as a number, and gets ${quote(value)}`,
        `begin it as a word, state: { ${name}: ${quote(value)} }: then the old word fades and the new one comes`,
      );
    else good[name] = value;
  }
  return good;
}

/** Whether nothing in this patch glides to another value. */
export const onlyTurns = (node, patch) =>
  Object.entries(patch).every(
    ([name, value]) =>
      node.kinds[name] === 'step' ||
      !node.tracks[name] ||
      Object.is(node.tracks[name].target(), value),
  ) && Object.keys(patch).some((name) => node.kinds[name] === 'step');

/** When what turns over does so, in a change from `from` on, `d` seconds long: at its half, or at once where nothing glides beside it. */
export function turnIn({ from, d }, isAlone, isGiven) {
  const long = isAlone && isGiven ? d : Math.min(d, LAST.turn);
  return { t: isAlone ? from : from + (d - long) / 2, d: long };
}

/** Whether this state still is the value() that it began as: .to({ x: 3 }) of the drawing gives it a number of its own. */
const isLed = ({ tracks }, follows, name) =>
  !!follows[name] && tracks[name].target() === tracks[name].first;

/** The numbers of a patch that are meant for a value() which a state follows. */
export const ledBy = (node, follows, patch) =>
  Object.entries(patch).filter(
    ([name, value]) => isLed(node, follows, name) && Number.isFinite(value),
  );

/** All else of it, without what stays as it is: the state follows its value. */
export const withoutLed = (node, follows, patch) =>
  Object.fromEntries(
    Object.entries(patch).filter(
      ([name, value]) =>
        !isLed(node, follows, name) ||
        !(Number.isFinite(value) || value === node.tracks[name].first),
    ),
  );
