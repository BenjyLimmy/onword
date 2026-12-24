// The two ends of a line or a step, and the curve that is meant when an author names none.

import { problem } from '../../part/index.js';
import { quote } from '../../problems.js';
import { readerOf } from '../shared/numbers.js';
import { numeric, ownerOf } from '../shared/plot.js';
import { curve } from './curve.js';

/**
 * The point an author names for a piece: a dot, a place, [x, y], or a number on the last curve.
 * It is told apart once and read at every frame: { at() → [x, y], node }.
 */
function pointOf(axes, ref, who) {
  if (ref?.def?.placeNow) {
    if (ownerOf(ref) !== axes) {
      problem(
        `${ref.title} belongs to other axes`,
        `give ${who} a dot or a place of the same axes`,
      );
      return null;
    }
    ref.used = true;
    return { node: ref, at: () => ref.def.placeNow.call(ref) };
  }
  if (Array.isArray(ref) && ref.length === 2 && ref.every(numeric)) {
    const [x, y] = ref.map(readerOf);
    return { at: () => [x(), y()] };
  }
  const on = lastCurve(axes);
  if (numeric(ref) && on) {
    const x = readerOf(ref);
    return { node: { read: () => ({ on }) }, at: () => [x(), on.read().fn(x())] };
  }
  problem(
    `${who} cannot start or end at ${quote(ref)}`,
    'give it dots, places or numbers: ax.line(a, b), ax.line([3, 9], [5, 25])',
  );
  return null;
}

export function lastCurve(axes) {
  return axes.kids.findLast((kid) => kid.def === curve.def);
}

/** The two ends of a line or a step; an empty list when one of them is wrong. */
export function checkedPair(axes, p, q, who) {
  const from = pointOf(axes, p, who);
  const to = pointOf(axes, q, who);
  return from && to ? [from, to] : [];
}
