// Sums with polygons: their area, what they have in common, whether they meet.
import { mix } from '../../time/index.js';

/** With its sign: a ring that runs with the clock counts as a hole. */
export const signedArea = (ring) =>
  ring.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = ring[(i + 1) % ring.length];
    return sum + x * nextY - nextX * y;
  }, 0);

const counterClockwise = (ring) => (signedArea(ring) < 0 ? [...ring].reverse() : ring);

/** What of a ring lies left of the line from p to q. */
function leftOf(ring, [px, py], [qx, qy]) {
  const distance = ([x, y]) => (qx - px) * (y - py) - (qy - py) * (x - px);
  const kept = [];
  ring.forEach((point, i) => {
    const next = ring[(i + 1) % ring.length];
    const here = distance(point);
    const there = distance(next);
    if (here >= -1e-12) kept.push(point);
    const crosses = (here > 1e-12 && there < -1e-12) || (here < -1e-12 && there > 1e-12);
    if (!crosses) return;
    const share = here / (here - there);
    kept.push([point[0] + (next[0] - point[0]) * share, point[1] + (next[1] - point[1]) * share]);
  });
  return kept;
}

/** What of polygon a lies in b, which bulges nowhere inwards. */
export function commonPart(a, b) {
  const border = counterClockwise(b);
  let rest = counterClockwise(a);
  for (let i = 0; i < border.length && rest.length; i++) {
    rest = leftOf(rest, border[i], border[(i + 1) % border.length]);
  }
  return rest;
}

/** What of a lies outside b: a, and what they share as a hole, wound the other way. */
export const partOutside = (a, b) => {
  const hole = commonPart(a, b);
  return hole.length ? [counterClockwise(a), [...hole].reverse()] : [counterClockwise(a)];
};

/** Whether a point lies in a polygon. */
export const contains = (ring, [x, y]) => {
  let isInside = false;
  ring.forEach(([x0, y0], i) => {
    const [x1, y1] = ring[(i + 1) % ring.length];
    if (y0 > y !== y1 > y && x < ((x1 - x0) * (y - y0)) / (y1 - y0) + x0) isInside = !isInside;
  });
  return isInside;
};

/** Whether a point lies in a figure with holes. */
const isIn = (rings, point) => rings.filter((ring) => contains(ring, point)).length % 2 === 1;

const LOOKS = 16;

/** Whether a line of points runs through a figure. */
const lineMeets = (line, rings) =>
  line.slice(1).some(([x, y], i) => {
    const [fromX, fromY] = line[i];
    return Array.from({ length: LOOKS }, (_, j) => (j + 0.41) / LOOKS).some((p) =>
      isIn(rings, [mix(fromX, x, p), mix(fromY, y, p)]),
    );
  });

/** Whether two figures { rings, open, box } lie over each other, more than at an edge. */
export function shapesMeet(a, b) {
  if (a.open) return !b.open && lineMeets(a.rings[0], b.rings);
  if (b.open) return lineMeets(b.rings[0], a.rings);
  const x = Math.max(a.box.x0, b.box.x0);
  const y = Math.max(a.box.y0, b.box.y0);
  const w = Math.min(a.box.x1, b.box.x1) - x;
  const h = Math.min(a.box.y1, b.box.y1) - y;
  if (!(w > 1e-6 && h > 1e-6)) return false;
  for (let i = 0; i < LOOKS * LOOKS; i++) {
    // the odd shares keep the point off a line that halves the box
    const across = (i % LOOKS) + 0.41;
    const up = Math.floor(i / LOOKS) + 0.52;
    const point = [x + (w * across) / LOOKS, y + (h * up) / LOOKS];
    if (isIn(a.rings, point) && isIn(b.rings, point)) return true;
  }
  return false;
}
