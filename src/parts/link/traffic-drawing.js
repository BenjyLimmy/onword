// How the traffic on a link looks: its marks, and the road on which large ones go.

import { clamp, smooth } from '../../part/index.js';
import { LOST_HUE } from '../shared/contact.js';
import { FAIL_S } from '../shared/failed-message.js';
import { pointAt, wayBetween } from '../shared/way-geometry.js';
import { GAP_PX, hueAt, sizeOfMarks } from './traffic.js';
import { besideMessage, marksAt, roadOf } from './traffic-road.js';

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
  for (const { px, seen, from, isLost, falls } of marksAt(link, road, s.t)) {
    if (px > road.all * s.enter) continue;
    const leg = road.legs.findLast((one) => one.from <= px);
    const fill = isLost ? LOST_HUE : (hueAt(traffic, from) ?? s.hue ?? 'ink');
    const at = px - leg.from - size.px / 2;
    pen.group({ alpha: share * seen }, () => {
      if (falls === undefined) drawMark(pen, leg, at, size.px, fill);
      else drawRefused(pen, leg, at, size.px, fill, falls);
    });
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

/** What is refused goes down at the door, so many times its size, and then so far back. */
const REFUSED = { down: 1.25, back: 60 };

/** Out of the way of the next one, and back beside it. */
function drawRefused(pen, { way }, at, px, fill, seconds) {
  const [x, y, dx, dy] = pointAt(way, at);
  const isLevel = Math.abs(dx) >= Math.abs(dy);
  const aside = REFUSED.down * px * smooth(clamp((seconds - 0.05) / 0.28));
  const back = REFUSED.back * smooth(clamp((seconds - 0.2) / (FAIL_S - 0.2)));
  const place = {
    x: x - dx * back + (isLevel ? 0 : aside),
    y: y - dy * back + (isLevel ? aside : 0),
  };
  pen.group(place, () =>
    pen.rect(-px / 2, -px / 2, px, px, { fill, radius: Math.round(px * CORNER) }),
  );
}
