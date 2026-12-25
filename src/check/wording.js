// How the checks write a time, a way and a step.
import { bare, short } from '../problems.js';

export const atTime = (t) => `at ${t.toFixed(1)} s`;
export const inSeconds = (n) => `${Math.max(0, n).toFixed(1)} s`;
/** Rounded to ten, with commas. */
export const inPixels = (n) => String(Math.round(n / 10) * 10).replace(/\B(?=(\d{3})+$)/g, ',');

/** What goes a way, as the film calls it. */
export function travellerOf(film, { node, t, d }) {
  if (!node.def.carrier) return bare(node, film, t + d / 2);
  if (node.text) return `"${short(node.text)}"`;
  return node.load ? bare(node.load, film, t) : 'a message';
}

/** The word at which a step begins. */
export function startOf({ word }) {
  if (word === null) return 'before the line';
  return word === '(end)' ? 'the end of the line' : `"${word}"`;
}

/** More things of which the same is said, behind the first one. */
export function soDo(names, most) {
  if (!names.length) return '';
  const rest = names.length > most ? ` and ${names.length - most} more` : '';
  return `; so ${names.length > 1 ? 'do' : 'does'} ${names.slice(0, most).join(', ')}${rest}`;
}
