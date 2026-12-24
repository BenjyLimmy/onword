// What a thing stands in, at any moment.
import { clock } from '../time/index.js';

/** What a thing stands in at t; nothing before it has a place. */
export const parentAt = (node, t = clock.t) => node.homes.findLast((home) => home.t <= t)?.parent;

/** The same; before it has a place, what it belongs to. */
export const holderAt = (node, t = clock.t) => parentAt(node, t) ?? node.owner ?? node.maker;

/** Whether a thing is this one or stands in it. */
export function standsIn(node, outer, t = clock.t) {
  for (let up = node; up; up = holderAt(up, t)) if (up === outer) return true;
  return false;
}

/** The thing itself, and from the inside out all that it stands in, by a rule that gives the next. */
export function chainOf(node, holderOf) {
  const chain = [];
  for (let up = node; up; up = holderOf(up)) chain.push(up);
  return chain;
}

/** Whether it stands on one of the parts of these names, at any depth. */
export function standsOn(node, ...names) {
  return chainOf(parentAt(node), parentAt).some((up) => names.includes(up.def.name));
}
