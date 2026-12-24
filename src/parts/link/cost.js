// What a way costs: its length, what it runs through, and the lines it crosses.

import { around, grown, lengthInside, lengthOf } from '../shared/way-geometry.js';
import { pathOf } from './path.js';

/** From the edge of the frame. */
const MARGIN_PX = 30;

/** Gives a line its path along the way it has now, and what that costs: its length, what it runs through, whether it leaves the frame, if there is one. */
export function priceWay(line, frame) {
  const { way, a, b, lane } = line;
  const sa = line.sa ?? way.sa;
  const sb = line.sb ?? way.sb;
  const key = `${sa}|${sb}`;
  way.paths ??= new Map();
  if (!way.paths.has(key)) {
    const path = pathOf({ ...way, sa, sb }, a, b, lane);
    way.paths.set(key, { path, cost: costAlone(path, line, frame) });
  }
  return Object.assign(line, way.paths.get(key));
}

function costAlone(path, { way, near, frames, home }, frame) {
  const leavesFrame =
    frame &&
    path.some(
      ([x, y]) =>
        x < MARGIN_PX || y < MARGIN_PX || x > frame.w - MARGIN_PX || y > frame.h - MARGIN_PX,
    );
  return (
    lengthOf(path) +
    way.extra +
    lengthInside(path, near) * 60 +
    lengthInside(path, frames) * 1.5 +
    (home ? lengthOutside(path, home) * 12 : 0) +
    (leavesFrame ? 5000 : 0)
  );
}

/** How many px of a way lie outside this box. */
export const lengthOutside = (path, box) => Math.max(0, lengthOf(path) - lengthInside(path, [box]));

/** How many px of a way run on other ways; `allowed` px on each are free. */
export function touchingLength(way, others, allowed) {
  const stretchBoxes = (other) =>
    other.slice(1).map(([x, y], i) => {
      const [x0, y0] = other[i];
      const ends = [
        { x, y, w: 0, h: 0 },
        { x: x0, y: y0, w: 0, h: 0 },
      ];
      return grown(around(ends), 9);
    });
  return others.reduce(
    (sum, other) => sum + Math.max(0, lengthInside(way, stretchBoxes(other)) - allowed),
    0,
  );
}

const clashCosts = new WeakMap();

/** What it costs that two lines cross, or run on each other; that they meet at one end is as it should be. */
export function clashCost({ path: p }, { path: q }) {
  if (!clashCosts.has(p)) clashCosts.set(p, new WeakMap());
  const known = clashCosts.get(p);
  if (!known.has(q)) known.set(q, crossings(p, q) * 500 + touchingLength(p, [q], 60) * 40);
  return known.get(q);
}

/** How often one way crosses another. */
export function crossings(p, q) {
  const [a, b] = [boundsOf(p), boundsOf(q)];
  if (a[0] > b[2] || b[0] > a[2] || a[1] > b[3] || b[1] > a[3]) return 0;
  let n = 0;
  for (let i = 1; i < p.length; i++)
    for (let j = 1; j < q.length; j++)
      if (areApart(p[i - 1], p[i], q[j - 1], q[j]) && areApart(q[j - 1], q[j], p[i - 1], p[i])) n++;
  return n;
}

/** Whether two points lie on different sides of the line from p to q. */
const areApart = (p, q, one, other) => sideOfLine(p, q, one) * sideOfLine(p, q, other) < 0;
const sideOfLine = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);

function boundsOf(way) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of way) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0, y0, x1, y1];
}
