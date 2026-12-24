// Points, slopes and stretches of a curve, on the plot and on screen.
import { clamp, mix } from '../../part/index.js';
import { clock } from '../../time/index.js';

/** Between two looks at how far a curve has been drawn. */
export const CURVE_LOOK_S = 0.05;
const DOT_HALF_PX = 14;
/** Between two points the curve may be so far from the straight line that is drawn. */
const OFF_LINE_PX = 1;
/** Two points are no closer. */
const LEAST_STEP_PX = 1;
/** Where a curve is looked at between two points: at no even shares, or a wave could fit in between. */
const LOOKS = [0.5, 0.309, 0.809];
/** A curve swings too fast for the screen when it does in so much of its width. */
const TOO_FAST_SHARE = 0.1;

export const tangent = (fn, x, h) => (fn(x + h) - fn(x - h)) / (2 * h);

/** A slope for each point with which a sweep never goes beyond a point. */
function slopesAt(points) {
  const rises = points
    .slice(1)
    .map((p, i) => (p[1] - points[i][1]) / (p[0] - points[i][0] || Infinity));
  return points.map((_, i) => {
    const before = rises[i - 1] ?? rises[i];
    const after = rises[i] ?? rises[i - 1];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
}

/**
 * A rule through points, straight from one to the next or in one
 * smooth sweep. It is defined between the first and the last.
 */
export function curveThrough(data, sweep) {
  const points = data.map(([x, y]) => [x, y]).sort((a, b) => a[0] - b[0]);
  const last = points.length - 1;
  const slopes = slopesAt(points);
  const fn = (x) => {
    if (!(x >= points[0][0] - 1e-9 && x <= points[last][0] + 1e-9)) return NaN;
    let i = last - 1;
    while (i > 0 && points[i][0] > x) i--;
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const w = x1 - x0;
    const u = w ? clamp((x - x0) / w) : 1;
    if (!sweep) return mix(y0, y1, u);
    return (
      y0 * (1 + 2 * u) * (1 - u) ** 2 +
      w * slopes[i] * u * (1 - u) ** 2 +
      y1 * u * u * (3 - 2 * u) +
      w * slopes[i + 1] * u * u * (u - 1)
    );
  };
  return Object.assign(fn, { isShape: true, knots: points });
}

/** What was drawn stays, also when the value that draws the curve goes back. */
function farthestSoFar(node) {
  const list = node?.farthestSoFar;
  if (!list) return -Infinity;
  return list[Math.min(list.length - 1, Math.max(0, Math.floor(clock.t / CURVE_LOOK_S)))];
}

/** Where a curve is drawn at this frame, in units of x: from its beginning to its tip. */
export function drawnRange(s, up, node) {
  const { knots } = s.fn;
  const far = s.upTo === undefined ? -Infinity : farthestSoFar(node);
  return [
    Math.max(s.from ?? -Infinity, knots?.[0][0] ?? -Infinity, up.x[0]),
    Math.min(
      s.upTo === undefined || s.upTo === null ? Infinity : Math.max(s.upTo, far),
      s.to ?? Infinity,
      knots?.at(-1)[0] ?? Infinity,
      up.x[1],
    ),
  ];
}

/**
 * A curve in px of the plot, in pieces where it is not
 * defined. Its corners stay where they are while it grows.
 */
export function curvePieces(fn, up, from, to) {
  const [start, end] = up.x;
  const step = (end - start) / 200;
  const high = up.y0 - up.y1;
  const lo = Math.max(from ?? -Infinity, start - 4 * step);
  const hi = Math.min(to ?? Infinity, end + 4 * step);
  if (!(hi > lo)) return [];
  const pieces = [[]];
  const knots = (fn.knots ?? []).filter(([x]) => x >= lo && x <= hi);
  const add = (x, value) => {
    const y = up.toY(value) - up.y1;
    const last = pieces.at(-1).at(-1);
    if (typeof value !== 'number' || !Number.isFinite(y)) {
      if (last) pieces.push([]);
      return;
    }
    const wraps = last && Math.abs(y - last[1]) > 3 * high && y < 0 !== last[1] < 0;
    if (wraps) pieces.push([]); // it leaves at one end and comes back at the other
    pieces.at(-1).push([up.toX(x) - up.x0, clamp(y, -20 * high, 21 * high)]);
  };
  let before = null;
  let tooFast = 0;
  const addUpTo = (x, value) => {
    if (before) {
      const between = pointsBetween(fn, up, before, [x, value]);
      for (const point of between) add(...point);
      tooFast += between.tooFast;
    }
    add(x, value);
    before = [x, value];
  };
  const addWithKnots = (x) => {
    while (knots.length && knots[0][0] <= x) addUpTo(...knots.shift());
    addUpTo(x, fn(x));
  };
  addWithKnots(lo);
  for (let i = Math.floor(lo / step + 1e-6) + 1; i * step < hi - step * 1e-6; i++) {
    addWithKnots(i * step);
  }
  addWithKnots(hi);
  const drawn = pieces.filter((points) => points.length > 1);
  drawn.tooFast = tooFast > TOO_FAST_SHARE * (up.toX(hi) - up.toX(lo));
  return drawn;
}

/**
 * The points between two of a curve that it takes to draw what it does there. `tooFast`: the px in
 * which it swings to and fro more often than that can show.
 */
function pointsBetween(fn, up, a, b) {
  const points = [];
  points.tooFast = 0;
  const halve = ([x0, y0], [x1, y1]) => {
    const looks = LOOKS.map((share) => [share, fn(mix(x0, x1, share))]);
    const off = looks.map(([share, y]) => up.toY(y) - up.toY(mix(y0, y1, share)));
    if (!off.some((px) => Math.abs(px) > OFF_LINE_PX)) return;
    const wide = up.toX(x1) - up.toX(x0);
    if (wide <= LEAST_STEP_PX) {
      const isWave = Math.min(...off) < -OFF_LINE_PX && Math.max(...off) > OFF_LINE_PX;
      if (isWave) points.tooFast += wide;
      return;
    }
    const middle = [mix(x0, x1, 0.5), looks[0][1]];
    halve([x0, y0], middle);
    points.push(middle);
    halve(middle, [x1, y1]);
  };
  halve(a, b);
  return points;
}

/** The angle at which a curve passes x on screen, seen over the width of a dot. */
export function screenAngle(fn, x, up) {
  const h = (DOT_HALF_PX * (up.x[1] - up.x[0])) / (up.x1 - up.x0);
  const angle = Math.atan2(up.toY(fn(x - h)) - up.toY(fn(x + h)), 2 * DOT_HALF_PX);
  return Number.isFinite(angle) ? angle : 0;
}

/** The stretches, in px of the axes, where two lines { f, lo, hi } lie on each other. */
export function sharedStretches(one, two) {
  const lo = Math.max(one.lo, two.lo);
  const hi = Math.min(one.hi, two.hi);
  if (!(hi - lo > 8)) return [];
  const stretches = [];
  let from = null;
  for (let i = 0; i <= 96; i++) {
    const x = mix(lo, hi, i / 96);
    const meets = Math.abs(one.f(x) - two.f(x)) < 5;
    if (meets) from ??= x;
    if (from === null || (meets && i < 96)) continue;
    const to = meets ? x : mix(lo, hi, (i - 1) / 96);
    if (to - from > 40) stretches.push([from, to]);
    from = null;
  }
  return stretches;
}
