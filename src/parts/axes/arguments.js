import { isLive, problem } from '../../part/index.js';
import { quote } from '../../problems.js';
import { curveThrough } from './curve-geometry.js';
import { formatTick } from './ticks.js';

/** An object with options; a value() is none here. */
export const isPlainOptions = (v) =>
  v && typeof v === 'object' && !v.isValue && Object.getPrototypeOf(v) === Object.prototype;

export const isWindow = (v) =>
  isLive(v) ||
  v?.isValue ||
  (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) && v[0] < v[1]);

/** Tells that a piece has no such option, and gives a name with which the change does no harm. */
export const unknownProp = (node, name) => {
  problem(`${node.title} has no "${name}"`, `it has ${node.names.join(', ')}`);
  return 'label';
};

const isPair = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite);

/**
 * [[x, y], ...] as [x, y, 1, x, y, 1, ...], each with
 * how much of it is there; null for anything else.
 */
export function flatPoints(data, who = 'points') {
  if (Array.isArray(data) && data.every(isPair)) return data.flatMap(([x, y]) => [x, y, 1]);
  problem(`${who} need${who === 'points' ? '' : 's'} pairs of numbers`, 'give [[1, 3], [2, 5.5]]');
  return null;
}

export function curveFromPoints(data, sweep) {
  if (data.length < 2) {
    problem('a curve through one point', 'give it two points or more: [[0, 1], [4, 3]]');
    return null;
  }
  if (!flatPoints(data, 'a curve through points')) return null;
  const back = data.findIndex(([x], i) => i && x < data[i - 1][0]);
  if (back > 0) {
    problem(
      `the points of a curve go to the right, and ${data[back][0]} comes after ${data[back - 1][0]}`,
      'put them in the order of x',
    );
  }
  return curveThrough(data, sweep);
}

/** Values of a curve inside a window: at its own points, or at 21 places. */
const valuesIn = (fn, [from, to]) =>
  fn.knots
    ? fn.knots.filter(([x]) => x >= from && x <= to).map(([, y]) => y)
    : Array.from({ length: 21 }, (_, i) => fn(from + ((to - from) * (i + 0.5)) / 21));

export function checkCurve(axes, fn) {
  if (typeof fn !== 'function') {
    if (fn !== null) {
      problem(
        `a curve needs a function or points, not ${quote(fn)}`,
        'write ax.curve((x) => x * x) or ax.curve([[0, 1], [4, 3]])',
      );
    }
    return false;
  }
  const range = axes.now.x;
  const values = valuesIn(fn, range);
  if (values.some(Number.isFinite)) return true;
  problem(
    `the curve has no value between ${formatTick(range[0])} and ${formatTick(range[1])}`,
    values.some((v) => v === undefined)
      ? 'its function returns nothing: write (x) => x * x, without braces'
      : 'check the function or the window of the axes',
  );
  return false;
}

/** Tells an author who points outside the window; the piece is made all the same. */
export function checkInside(axes, x, y, who) {
  const range = axes.now.wide ?? axes.now;
  const isOutside = ([name, v]) =>
    typeof v === 'number' &&
    !isLive(axes.tracks[name].target()) &&
    (v < range[name][0] - 1e-9 || v > range[name][1] + 1e-9);
  const outside = Object.entries({ x, y }).find(isOutside);
  if (!outside) return;
  const [name, v] = outside;
  const [from, to] = range[name].map(formatTick);
  problem(
    `${who} at ${name} = ${formatTick(v)} is outside the axes`,
    `${name} runs from ${from} to ${to}; give the axes a wider window or another place`,
  );
}
