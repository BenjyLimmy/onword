// Ways as lists of points: length, a point on one, a piece of one, curves, corners, blending; and boxes.
import { clamp, mix } from '../../part/index.js';

/** Room between an arrow and what it points at. */
export const CLEAR = 12;

const distance = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
export function lengthOf(way) {
  let sum = 0;
  for (let i = 1; i < way.length; i++) sum += distance(way[i - 1], way[i]);
  return sum;
}

/** How long each stretch of the way is. */
const lengths = (way) => way.slice(1).map((q, i) => distance(way[i], q));
/** The point after `l` px of the way: [x, y, dx, dy], with the direction there. `long`: the lengths of its stretches, if they are known. */
export function pointAt(way, l, long) {
  for (let i = 1; i < way.length; i++) {
    const d = long ? long[i - 1] : distance(way[i - 1], way[i]);
    if ((l <= d || i === way.length - 1) && d > 0) {
      const [a, b] = [way[i - 1], way[i]];
      const f = clamp(l / d, i === 1 ? -Infinity : 0, 1);
      return [mix(a[0], b[0], f), mix(a[1], b[1], f), (b[0] - a[0]) / d, (b[1] - a[1]) / d];
    }
    l -= d;
  }
  return [...way[0], 1, 0];
}

/** The stretch of the way between two lengths. */
export function wayBetween(way, from, to) {
  const out = [pointAt(way, from).slice(0, 2)];
  let sum = 0;
  for (let i = 1; i < way.length; i++) {
    sum += distance(way[i - 1], way[i]);
    if (sum > from + 0.5 && sum < to - 0.5) out.push(way[i]);
  }
  return [...out, pointAt(way, to).slice(0, 2)];
}

const POINTS = 40;
function resampled(way) {
  const all = lengthOf(way);
  return Array.from({ length: POINTS }, (_, i) =>
    i === POINTS - 1 ? way.at(-1) : pointAt(way, (all * i) / (POINTS - 1)),
  );
}
/** One way bends into another. */
export function blend(a, b, p) {
  if (p <= 0 || a === b) return a;
  if (p >= 1) return b;
  if (a.length !== b.length) {
    a = resampled(a);
    b = resampled(b);
  }
  return a.map((q, i) => [mix(q[0], b[i][0], p), mix(q[1], b[i][1], p)]);
}

/** Leaves square and arrives square in one calm bend; the last px are straight, so that the head sits true. */
export function swing([x0, y0], [x1, y1], down, tip = 26) {
  const [a0, b0, a1, b1] = down ? [y0, x0, y1, x1] : [x0, y0, x1, y1];
  const end = a1 - Math.sign(a1 - a0) * Math.min(tip, Math.abs(a1 - a0) / 3);
  const k = 0.55;
  const out = [];
  if (Math.abs(b1 - b0) < 0.5)
    return [
      [x0, y0],
      [x1, y1],
    ];
  for (let i = 0; i <= 36; i++) {
    const t = i / 36;
    const u = 1 - t;
    const [A, B, C, D] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    const a = A * a0 + B * mix(a0, end, k) + C * mix(end, a0, k) + D * end;
    const b = (A + B) * b0 + (C + D) * b1;
    out.push(down ? [b, a] : [a, b]);
  }
  if (tip) out.push([x1, y1]);
  return out;
}

/** Straight stretches with round corners. */
export function rounded(points, radius) {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [p, c, q] = [points[i - 1], points[i], points[i + 1]];
    const [a, b] = [distance(p, c), distance(c, q)];
    const r = Math.min(radius, a / 2, b / 2);
    if (r < 1) {
      out.push(c);
      continue;
    }
    const s = [mix(c[0], p[0], r / a), mix(c[1], p[1], r / a)];
    const e = [mix(c[0], q[0], r / b), mix(c[1], q[1], r / b)];
    for (let j = 0; j <= 8; j++) {
      const t = j / 8;
      const u = 1 - t;
      const k = 0.45; // a cubic very near to a quarter of a circle
      out.push(
        [0, 1].map(
          (n) =>
            u * u * u * s[n] +
            3 * u * u * t * mix(c[n], s[n], k) +
            3 * u * t * t * mix(c[n], e[n], k) +
            t * t * t * e[n],
        ),
      );
    }
  }
  return [...out, points.at(-1)];
}

export const middle = (r) => [r.x + r.w / 2, r.y + r.h / 2];
export const grown = (r, by) => ({ x: r.x - by, y: r.y - by, w: r.w + 2 * by, h: r.h + 2 * by });
export const around = (rects) => {
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  return {
    x,
    y,
    w: Math.max(...rects.map((r) => r.x + r.w)) - x,
    h: Math.max(...rects.map((r) => r.y + r.h)) - y,
  };
};

/** From middle to middle, stopping clear of both; `shift` moves it sideways, for lines that run beside each other. */
export function straight(a, b, { boxA = a, boxB = b, shift = 0, clear = CLEAR } = {}) {
  const p = middle(a);
  const q = middle(b);
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  const d = [q[0] - p[0], q[1] - p[1]];
  const turn = d[0] < 0 || (d[0] === 0 && d[1] < 0) ? -1 : 1;
  const off = [(-d[1] / long) * shift * turn, (d[0] / long) * shift * turn];
  for (const i of [0, 1]) {
    p[i] += off[i];
    q[i] += off[i];
  }
  const reach = (r, c, s) =>
    Math.min(
      ...[0, 1].map((i) => {
        const v = d[i] * s;
        return Math.abs(v) < 0.01
          ? Infinity
          : ((v > 0 ? [r.x + r.w, r.y + r.h][i] : [r.x, r.y][i]) - c[i]) / v;
      }),
    );
  const from = reach(boxA, p, 1) + clear / long;
  const to = 1 - reach(boxB, q, -1) - clear / long;
  const at = (t) => [p[0] + d[0] * t, p[1] + d[1] * t];
  return from < to ? [at(from), at(to)] : [at((from + to) / 2), at((from + to) / 2 + 0.001)];
}

/** How many px of the way lie in these boxes. Asked thousands of times while a film is built: most boxes are nowhere near, and the lengths are measured once. */
export function lengthInside(way, rects) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of way) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const near = rects.filter((r) => r.x < x1 && r.x + r.w > x0 && r.y < y1 && r.y + r.h > y0);
  if (!near.length) return 0;
  const long = lengths(way);
  const all = long.reduce((a, b) => a + b, 0);
  const n = Math.max(2, Math.ceil(all / 10));
  let hit = 0;
  for (let i = 0; i <= n; i++) {
    const [x, y] = pointAt(way, (all * i) / n, long);
    if (near.some((r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h)) hit++;
  }
  return (hit * all) / n;
}
