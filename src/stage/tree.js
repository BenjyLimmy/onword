// A thing with all that stands in it, and its place in the picture.

import { Track } from '../time/index.js';

/** The line that goes on for one that was given to another part. */
export function successor(x) {
  let last = x;
  while (last?.heir) last = last.heir;
  return last;
}

/** The kids of a thing and what it holds. */
export const within = (node) => [...node.members.target(), ...node.extras.target()];

/** A thing, its kids and what it holds, all the way down. */
export function each(node, fn) {
  fn(node);
  for (const kid of node.members.target()) each(kid, fn);
  for (const held of node.extras.target()) each(held, fn);
}

export function tree(list) {
  const all = [];
  for (const x of list) each(x, (n) => all.push(n));
  return all;
}

export function repeated(root) {
  const met = new Set();
  let twice = null;
  each(root, (n) => {
    if (met.has(n)) twice ??= n;
    met.add(n);
  });
  return twice;
}

/** From t on a thing stands in this parent; for d seconds it is on its way there. */
export function giveHome(node, parent, t, d = 0, small = false) {
  node.homes.push({ t, d, parent, slot: new Track(null), small });
}
