// How the traffic on a link looks: its marks, and the road on which large ones go.

import { clamp } from '../../part/index.js';
import { pointAt, wayBetween } from '../shared/way-geometry.js';
import { besideMessage, GAP_PX, hueAt, marksAt, roadOf, sizeOfMarks } from './traffic.js';

const CORNER = 0.2; // of the side of a mark

/** How far the road is from the colour of a well to that of a border: seen on any ground, and never strong. */
const ROAD_INK = 0.5;

/** Neutral, or the pale colour of the link where it has one; stronger while it is marked. */
function roadInk(s) {
  const pale = (hue) => (hue ? `${hue}.soft` : 'sunk');
  const hue = Array.isArray(s.as) ? s.as : s.hue;
  if (Array.isArray(hue)) return [pale(hue[0]), pale(hue[1]), hue[2]];
  return hue ? pale(hue) : ['sunk', 'line', Math.max(ROAD_INK, s.marked ?? 0)];
}

/** Whether a link is drawn as a road: its line and its head then are not. */
export const isRoad = (link) => !!link.traffic && !!sizeOfMarks(link.traffic).road;

/** The road over all legs. `upTo`: how much of it is there yet. */
export function drawRoad(link, pen, s) {
  const size = sizeOfMarks(link.traffic);
  const { legs } = roadOf(s, size);
  const style = { stroke: roadInk(s), width: size.road, cap: 'flat', head: 'none' };
  legs.forEach(({ way, long }, i) => {
    const drawn = long * clamp(s.enter * legs.length - i);
    const half = i === s.leg ? GAP_PX * clamp(s.broken * 1.4) : 0;
    for (const [from, to] of [
      [0, long / 2 - half],
      [long / 2 + half, long],
    ]) {
      if (drawn > from) pen.arrow(wayBetween(way, from, Math.min(to, drawn)), style);
    }
  });
}

/** The marks over the line. */
export function drawTraffic(link, pen, s) {
  const { traffic } = link;
  if (!traffic) return;
  const size = sizeOfMarks(traffic);
  const road = roadOf(s, size);
  if (road.last < 2 * size.slot) return;
  const share = besideMessage(link, s.t);
  for (const { px, seen, from } of marksAt(link, road, s.t)) {
    if (px > road.all * s.enter) continue;
    const leg = road.legs.findLast((one) => one.from <= px);
    const fill = hueAt(traffic, from) ?? s.hue ?? 'ink';
    pen.group({ alpha: share * seen }, () =>
      drawMark(pen, leg, px - leg.from - size.px / 2, size.px, fill),
    );
  }
}

/**
 * One mark with its middle at `at` px of a leg, turned as the way is there. Before the beginning and
 * behind the end it is inside the thing that stands there, so that what is over the border is cut off.
 */
function drawMark(pen, { way, long }, at, px, fill) {
  const half = px / 2;
  const isIn = at + half > long;
  const isOut = at < half;
  let border = at;
  if (isIn) border = long;
  else if (isOut) border = 0;
  const [x, y, dx, dy] = pointAt(way, border);
  const square = () =>
    pen.rect(at - border - half, -half, px, px, { fill, radius: Math.round(px * CORNER) });
  pen.group({ x, y, rotate: Math.atan2(dy, dx) / (2 * Math.PI) }, () => {
    if (isIn) pen.clip(-2 * px, -px, 2 * px, 2 * px, square);
    else if (isOut) pen.clip(0, -px, 2 * px, 2 * px, square);
    else square();
  });
}
