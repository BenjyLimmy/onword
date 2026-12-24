// A line that stands: what its ways cost at the moments before and after, so that it keeps its sides while its two ends stay where they are.

import { candidateWays } from './candidates.js';
import { priceWay } from './cost.js';

/** What it costs to leave at other sides than before: less than to cross a line, more than a way that is only shorter or calmer. */
const TURN = 400;
/** Px by which two places are the same. */
const SAME_PX = 1;

/** The sides of a way: with others it is another way to a viewer. */
export const sidesOf = ({ from, to, at = 0 }) => `${from} ${to} ${at}`;

/** Gives each line of this moment its `ways`, each with `alone`, what it costs where no other line is. `known`: those of lines that saw the same. */
export function priceWays(lines, frame, known) {
  for (const line of lines) {
    if (!known.has(line.key)) known.set(line.key, pricedWays(line, frame));
    line.ways = known.get(line.key);
    line.least = Math.min(...line.ways.map((way) => way.alone));
  }
}

function pricedWays(line, frame) {
  return candidateWays(line).map((way) => {
    const { cost } = priceWay({ ...line, way }, frame);
    return Object.assign(way, { alone: cost });
  });
}

/** Tells the lines of one moment which ones they are at the next: `next` and `before`, as long as both ends stay. */
export function joinLines(lines, later) {
  for (const line of lines) {
    const next = later.find((other) => other.link === line.link && other.leg === line.leg);
    if (!next || !standAsBefore(line, next)) continue;
    line.next = next;
    next.before = line;
  }
}

/** Whether the two ends have not moved against each other. */
function standAsBefore(line, next) {
  const [dx, dy] = [next.a.r.x - line.a.r.x, next.a.r.y - line.a.r.y];
  const isSame = (p, q) =>
    Math.abs(p.x + dx - q.x) < SAME_PX &&
    Math.abs(p.y + dy - q.y) < SAME_PX &&
    Math.abs(p.w - q.w) < SAME_PX &&
    Math.abs(p.h - q.h) < SAME_PX;
  return ['a', 'b'].every(
    (end) => isSame(line[end].r, next[end].r) && isSame(line[end].box, next[end].box),
  );
}

/** Adds to each way of a line `change`: what it costs to turn into it now, or out of it when something comes into its way later. */
export function priceChanges(line) {
  line.ways = line.ways.map((way) => ({
    ...way,
    change: costOfTurn(line.before?.way, way) + costLater(line, way),
  }));
}

/** Back from a way round something it is free: it was only there for what stood between. */
function costOfTurn(before, way) {
  if (!before || sidesOf(before) === sidesOf(way)) return 0;
  return before.kind === 'bridge' && way.kind !== 'bridge' ? 0 : TURN;
}

/** How much more a way falls behind the best one at a later moment than now, because something has come into its way; at most what it costs to turn then. */
function costLater(line, way) {
  const now = way.alone - line.least;
  let most = 0;
  for (let { next } = line; next && most < TURN; next = next.next) {
    const same = next.ways.filter((other) => sidesOf(other) === sidesOf(way));
    const cost = Math.min(...same.map((other) => other.alone));
    most = Math.max(most, cost - next.least - now);
  }
  return Math.min(most, TURN);
}
