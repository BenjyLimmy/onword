// When a part is ended: it goes out, fails, becomes an outline or is taken out of the picture. From
// then on it takes nothing in, until something is there again.

import { rig } from '../../part/index.js';

/** The states in which nobody is there who could take something in. */
const ENDS = new Set(['ghost', 'no']);

/** Whether a prop of a part says with this value that it is ended. */
export function saysEnd({ def }, name, value) {
  if (name === 'state') return ENDS.has(value);
  if (name === 'out' || name === 'broken') return value > 0.5;
  return !!def.ends && name in def.ends && value === def.ends[name];
}

/** The props of a part that can say that it is ended. */
const TELLING = ['state', 'out'];
const tellingOf = ({ def, tracks }) =>
  [...TELLING, ...Object.keys(def.ends ?? {})].filter((name) => tracks[name]);

/** When a change is there: one that is struck looks different a moment later (contacts.js). */
const timeOf = (key) => key.blow ?? key.t;

const valueAt = ({ first, keys }, t) => {
  const key = keys.findLast((one) => timeOf(one) <= t);
  return key ? key.to : first;
};

/** Taken out by itself, and not because another picture comes. */
const removals = ({ seen: { keys } }) =>
  keys.filter(
    (key, i) =>
      key.to === 0 &&
      (keys[i - 1]?.to ?? 0) > 0 &&
      !rig.film.pictures.some((picture) => Math.abs(picture.t - key.t) < 0.02),
  );

const isRemoved = (node, t) => {
  const last = node.seen.keys.findLast((key) => key.t <= t);
  return !!last && removals(node).includes(last);
};

/** Whether a part, or what it stands in, is ended at t. */
export function isEnded(node, t) {
  if (tellingOf(node).some((name) => saysEnd(node, name, valueAt(node.tracks[name], t))))
    return true;
  if (isRemoved(node, t)) return true;
  const holder = node.homeAt(t)?.parent ?? node.owner;
  return !!holder && isEnded(holder, t);
}

/** A part, and all that it ever stood in. */
function withHolders(node, known = new Set()) {
  if (known.has(node)) return known;
  known.add(node);
  const holders = [...node.homes.map(({ parent }) => parent), node.owner].filter(Boolean);
  for (const holder of holders) withHolders(holder, known);
  return known;
}

/** All moments at which a part, or what it ever stood in, may be ended. */
const endings = (node) =>
  [...withHolders(node)].flatMap((one) => [
    ...tellingOf(one).flatMap((name) =>
      one.tracks[name].keys.filter((key) => saysEnd(one, name, key.to)).map(timeOf),
    ),
    ...removals(one).map(({ t }) => t),
  ]);

/** The first moment from one second up to another at which a part is ended, or null. */
export function endBetween(node, from, to) {
  if (isEnded(node, from)) return from;
  const moments = endings(node).filter((t) => t > from && t <= to);
  return moments.sort((a, b) => a - b).find((t) => isEnded(node, t)) ?? null;
}

/** The changes with which somebody was there anew, after one second and up to another. */
export const beginningsBetween = (node, from, to) =>
  [...withHolders(node)].flatMap((one) =>
    tellingOf(one).flatMap((name) => {
      const { first, keys } = one.tracks[name];
      const wasEnded = (i) => saysEnd(one, name, i ? keys[i - 1].to : first);
      return keys.filter(
        (key, i) => key.t > from && key.t <= to && !saysEnd(one, name, key.to) && wasEnded(i),
      );
    }),
  );
