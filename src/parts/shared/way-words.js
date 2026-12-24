// Where the words on a way stand, and what they would lie on.
import { grown, lengthInside, lengthOf, pointAt } from './way-geometry.js';

/** What travels along a line is this high; a label on a line that carries something keeps clear of it. */
export const CHIP = 72;
export const WORDS = 44;

/** Shares of the way at which words may stand, the best first. */
const SHARES = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74];
/** px between the words and the edge of the frame. */
const FRAME_MARGIN = 24;

/**
 * The box of the words, beside the point `f` of the way, on the left (1) or right (-1) of who
 * walks it. When something of the size `carries` { w, h } travels on the line, they keep clear of
 * it.
 */
export function wordsAt(way, { f, side }, w, carries) {
  const [x, y, dx, dy] = pointAt(way, lengthOf(way) * f);
  const n = [dy * side, -dx * side];
  const reach = (box) => (Math.abs(n[0]) * box.w + Math.abs(n[1]) * box.h) / 2;
  const clearOf = carries ? reach(carries) + 6 + 16 * Math.abs(n[0]) : 14;
  const off = reach({ w, h: WORDS }) + clearOf;
  return { x: x + n[0] * off - w / 2, y: y + n[1] * off - WORDS / 2, w, h: WORDS };
}

export const overlapArea = (a, b) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** The room that a thing of this size takes on its way. */
export const boxesPassed = (way, { w, h }) => {
  const all = lengthOf(way);
  const n = Math.max(12, Math.ceil(all / 60));
  return Array.from({ length: n + 1 }, (_, i) => {
    const [x, y] = pointAt(way, (all * i) / n);
    return { x: x - w / 2, y: y - h / 2, w, h };
  });
};

/** The best spot for words: over the line or right of it, in its middle, unless something is there. */
export const bestSpot = (way, w, around) =>
  steadySpots([[{ spots: spotsByCost(way, w, around) }]])[0];

/**
 * One spot for each group of moments (every moment has its list of spots, in the same order).
 * Words change their place only where staying costs more: to the other side of the line, or along
 * it.
 */
export function steadySpots(groups) {
  let best = [];
  for (const group of groups) {
    const last = best;
    best = group[0].spots.map(({ f, side }, i) => {
      const cost = group.reduce((sum, { spots }) => sum + spots[i].cost, 0);
      const before = cheapestBefore(last, { f, side });
      return {
        cost: cost + (before?.cost ?? 0),
        path: [...(before?.path ?? []), { f, side, cost }],
      };
    });
  }
  if (!best.length) return [];
  return best.reduce((a, b) => (b.cost < a.cost - 0.01 ? b : a)).path;
}

/** From which of the spots before it costs least to go to this one: { cost, path }. */
function cheapestBefore(last, { f, side }) {
  let best = null;
  for (const { cost, path } of last) {
    const from = path.at(-1);
    const sum = cost + (from.side !== side ? 150 : 0) + (from.f !== f ? 20 : 0);
    if (!best || best.cost > sum + 0.01) best = { cost: sum, path };
  }
  return best;
}

/** Whether words lie on the edge of a frame. */
export const crossesBox = (r, e) =>
  overlapArea(grown(r, 4), e) > 0 &&
  !(r.x > e.x + 4 && r.y > e.y + 4 && r.x + r.w < e.x + e.w - 4 && r.y + r.h < e.y + e.h - 4);

const leavesFrame = (r, frame) =>
  r.x < FRAME_MARGIN ||
  r.y < FRAME_MARGIN ||
  r.x + r.w > frame.w - FRAME_MARGIN ||
  r.y + r.h > frame.h - FRAME_MARGIN;

/** What it costs that the words stand in the box `r`: how much of the picture they are in the way of. */
function costOfBox(r, way, passing, { solid = [], edges = [], ways = [], frame }) {
  const bentWays = [...ways, ...(way.length > 2 ? [way] : [])];
  const near = grown(r, 14);
  const lengthOn = (lines, box) => lines.reduce((sum, line) => sum + lengthInside(line, [box]), 0);
  const costs = [
    solid.reduce((sum, box) => sum + overlapArea(grown(r, 6), box), 0) / 10,
    lengthOn(bentWays, grown(r, 2)) * 4,
    // beside another line they would seem to be that one's
    lengthOn(ways, grown(r, 24)) * 1.5,
    Math.max(0, ...passing.map((box) => overlapArea(r, box))) / 20,
    edges.filter((e) => crossesBox(r, e)).length * 400,
    // they would stand against the frame
    edges.filter((e) => !crossesBox(r, e) && crossesBox(near, e)).length * 40,
    frame && leavesFrame(r, frame) ? 1000 : 0,
  ];
  return costs.reduce((a, b) => a + b);
}

/** Every spot that words of the width `w` may take, with its cost. */
export function spotsByCost(way, w, around) {
  const { carries, side: wish = 1 } = around;
  const passing = carries ? boxesPassed(way, carries) : [];
  const [, , dx, dy] = pointAt(way, lengthOf(way) / 2);
  const better = (dx > 0.3 || (dx > -0.3 && dy > 0) ? 1 : -1) * wish; // over the line, or right of it
  return SHARES.flatMap((f) =>
    [better, -better].map((side) => {
      const r = wordsAt(way, { f, side }, w, carries);
      const place = Math.abs(f - 0.5) * 60 + (side === better ? 0 : 9);
      return { f, side, cost: costOfBox(r, way, passing, around) + place };
    }),
  );
}
