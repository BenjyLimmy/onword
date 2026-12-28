// The kinds of value a part may hold, and what lies between two values of a kind.

import { LAST } from './durations.js';
import { clamp, mix } from './easing.js';

/** A text or icon on its way to another one. `pen.text` and `pen.icon` know how to draw it. */
export class Swap {
  constructor(from, to, p) {
    this.from = from;
    this.to = to;
    this.p = p;
  }
}

const isEmpty = (v) => v === undefined || v === null || v === '' || v === false;
const present = (v) => (isEmpty(v) ? 0 : 1);
/** 0 when a value is empty, 1 when it is there, between the two while it comes or goes. */
export const amount = (v) =>
  v instanceof Swap ? mix(amount(v.from), present(v.to), v.p) : present(v);

/**
 * How much is seen of the old and of the new while one becomes the other in the same place: the old
 * one goes, then the new one comes; at once where nothing was there or nothing follows.
 */
export const turns = ({ from, to, p }) =>
  [present(to) ? 1 - 2 * p : 1 - p / 0.75, present(from) ? 2 * p - 1 : (p - 0.25) / 0.75].map((a) =>
    clamp(a),
  );
/** What had no number yet has the new one at once. */
const fromNumber = (a, b, p) => (typeof a === 'number' ? mix(a, b, p) : b);
const swap = (a, b, p) => (a === b ? b : new Swap(a instanceof Swap ? a.to : a, b, p));
export function numbers(a, b, p) {
  if (a && b && a.length === b.length) return b.map((v, i) => mix(a[i], v, p));
  return p < 0.5 ? a : b;
}

/** A place on axes, { node, at }: between two of them it is where a straight way has come to. */
const points = (a, b, p) => (a ? { ...b, at: () => numbers(a.at(), b.at(), p) } : b);

/** A colour on its way is `[from, to, share]`, which the pen mixes. */
function colour(a, b, p) {
  const from = Array.isArray(a) ? a[1] : a;
  // a function may give one that is on its way itself
  const to = Array.isArray(b) ? b[b[2] < 0.5 ? 0 : 1] : b;
  return from === to ? to : [from, to, p];
}

/**
 * Marks a function of numbers, the rule of a curve, as
 * a value; any other function is read at every frame.
 */
const shape = (fn) => {
  if (!fn || fn.isShape) return fn;
  const own = (x) => fn(x);
  own.isShape = true;
  return own;
};

/** The points of two rules, where both are defined: a rule through points is nothing outside them. */
function commonKnots(a, b) {
  const both = [a, b].filter(Boolean);
  const from = Math.max(...both.map((knots) => knots[0][0]));
  const to = Math.min(...both.map((knots) => knots.at(-1)[0]));
  return both
    .flat()
    .filter(([x]) => x >= from && x <= to)
    .sort((p, q) => p[0] - q[0]);
}

function shapes(a, b, p) {
  if (!a || !b) return b;
  const between = shape((x) => mix(a(x), b(x), p));
  const knots = commonKnots(a.knots, b.knots);
  if (knots.length) between.knots = knots;
  return between;
}

/**
 * The kinds. `d`: how long a change lasts ('long' fills the words about it). `room`: whether a
 * change can alter the room the part needs. `whole`: cannot be caught half way. `isNumber`: one
 * number, more or less of something.
 */
export const KINDS = {
  fixed: { d: 0, blend: (_, b) => b, room: true },
  amount: { d: LAST.state, blend: mix, isNumber: true },
  number: { d: LAST.move, blend: fromNumber, room: true, isNumber: true },
  count: { d: 'long', blend: mix, room: true, isNumber: true },
  text: { d: LAST.state, blend: swap, room: true, whole: true },
  icon: { d: LAST.state, blend: swap, room: true, whole: true },
  colour: { d: LAST.state, blend: colour, whole: true },
  numbers: { d: LAST.move, blend: numbers, room: true },
  point: { d: LAST.move, blend: points },
  shape: { d: LAST.change, blend: shapes, convert: shape },
  step: { d: LAST.turn, blend: (a, b, p) => (p < 0.5 ? a : b) },
};
