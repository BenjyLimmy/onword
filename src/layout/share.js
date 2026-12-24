// How a layout divides its length among those in it.
import { clamp } from '../time/index.js';

/**
 * Shares out a length: every item gets its natural size; what is left goes to those that can grow,
 * what is missing is taken from those that can shrink.
 */
export function shareOut(items, axis, room) {
  const wanted = items.map((n) => (axis ? n.h : n.w));
  const sum = wanted.reduce((a, b) => a + b, 0);
  const bound = items.map((n) => (room >= sum ? n.max : n.min)[axis]);
  const slack = bound.map((b, i) => Math.abs(b - wanted[i]));
  const all = slack.reduce((a, b) => a + b, 0);
  const p = all ? clamp(Math.abs(room - sum) / all) : 0;
  return wanted.map((v, i) => v + (bound[i] - v) * p);
}

/** The box a part takes across the flow: all of it if it can grow, and its shape if it has one. */
export function across(n, axis, room) {
  return clamp(room, Math.min(axis ? n.h : n.w, room), n.max[axis]);
}
