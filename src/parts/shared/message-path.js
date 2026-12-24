// Where a message is while it comes out of one thing, travels, and goes into another.

import { clamp, mix } from '../../part/index.js';
import { doorShut } from './failed-message.js';
import { landingPlace, pathToAim, placeAtDoor } from './landing.js';
import { lengthOf, pointAt, wayBetween } from './way-geometry.js';

/** Over so many px of its way a message grows as it comes out of a thing. */
const MOST_GROWTH_PX = 60;
/** Smaller than this part of its size a message is not drawn. */
const LEAST_SCALE = 0.2;
/** One that gets lost ends in the middle of the line: it goes there in this share of the leg. */
const SHARE_TO_LOSS = 0.35;

const mixPoints = (a, b, p) => [mix(a[0], b[0], p), mix(a[1], b[1], p)];

/** Where a message is while it goes from `stops[i]` to the next one (p 0 to 1), or through that one (1 to 2). It starts inside the one and ends inside the other. */
export function messagePlace(m, up, legs, i, p, w, h) {
  const ride = { m, up, legs, w, h };
  m.tight = false;
  m.there = 1;
  m.failure = null;
  m.grows = MOST_GROWTH_PX;
  return p > 1 ? placeInStop(ride, i, p - 1) : placeOnLine(ride, i, p);
}

/** The place in `stops[i]` where leg i begins. */
function departure(ride, i) {
  const { m, legs } = ride;
  const way = legs[i];
  const [x, y, dx, dy] = pointAt(way, 0);
  const isFirst = i === 0;
  return placeAtStop(ride, i, way, true, [x, y], [-dx, -dy], {
    outside: !!m.load && isFirst,
    clear: isFirst && !!m.sides?.[0],
  });
}

/** The place in `stops[i + 1]` where leg i ends. */
function arrival(ride, i) {
  const { m, legs } = ride;
  const way = legs[i];
  const [x, y, dx, dy] = pointAt(way, lengthOf(way));
  const isLast = i === legs.length - 1;
  return placeAtStop(ride, i + 1, way, false, [x, y], [dx, dy], {
    outside: isLast && !!(m.load || m.handed),
    clear: isLast && !!m.sides?.[1],
  });
}

function placeAtStop({ m, up, w, h }, j, way, turned, tip, dir, { outside, clear }) {
  const node = m.stops[j];
  if (m.fails?.how === 'refused' && j === m.fails.leg + (m.fails.back ? 0 : 1))
    return placeAtDoor(node, up, tip, dir, w, h);
  const isGoal = m.goal?.stop === j && !outside;
  return (
    (isGoal && pathToAim(m, node, up, way, turned, dir, w, h)) ||
    landingPlace(m, node, up, tip, dir, w, h, outside, clear)
  );
}

/** Inside the thing between leg i and the next. */
function placeInStop(ride, i, p) {
  const from = arrival(ride, i);
  const to = departure(ride, Math.min(i + 1, ride.legs.length - 1));
  if (from.edge || to.edge) ride.m.there = 0;
  return { at: mixPoints(from.at, to.at, p), k: ride.m.load ? 1 : mix(from.k, to.k, p) };
}

function placeOnLine(ride, i, p) {
  const { m, legs, w, h } = ride;
  const whole = legs[i];
  const fails = m.fails?.leg === i ? m.fails : null;
  const isLost = fails?.how === 'lost';
  const stop = isLost ? lengthToLoss(whole, w, h, fails.isCut) : lengthOf(whole);
  m.grows = Math.min(MOST_GROWTH_PX, stop / 3);
  const from = departure(ride, i);
  const to = arrival(ride, i);
  const way =
    from.cut || to.cut ? wayBetween(whole, from.cut ?? 0, lengthOf(whole) - (to.cut ?? 0)) : whole;
  const line = lengthOf(way);
  const all = from.long + line + to.long;
  let d = p * all;
  if (isLost && Math.abs(p - 0.5) > 0.14) {
    // all of it comes out, also where the line is short
    const outBy = (share, inside) => {
      const far = Math.max(inside + stop, m.grows);
      return Math.min(far, (share / SHARE_TO_LOSS) * Math.max(far, 3 * m.grows));
    };
    d = p < 0.5 ? outBy(p, from.long) : all - outBy(1 - p, to.long);
  }

  if (fails) m.failure = failureNow(ride, fails, way, d - from.long, { from, to, all });
  const at = pointOnRide(d, from, way, to);
  const [near, far] = d < from.long + line / 2 ? [from, to] : [to, from];
  const edges = m.load ? [] : [near.edge, whole.length === 2 && far.edge];
  const met = edges.filter((edge) => edge && isLevelWith(edge, at, w, h));
  const room = shrunkToRoom(met, at, w, h);
  m.tight = room.k < 1;
  m.there = room.seen ? 1 : 0;
  return { at: room.at, k: room.k * mix(1, near.k, depthInside(d, from, line, to)) };
}

/** What its fall depends on, `along` px on the line where a message fails: `heading`, `below` and the `door`, as they are used in failed-message.js. */
function failureNow({ h }, { how, isCut, back }, way, along, { from, to, all }) {
  const line = lengthOf(way);
  const [, , dx, dy] = pointAt(way, clamp(along, 0, line));
  const heading = back ? [-dx, -dy] : [dx, dy];
  const { door } = back ? from : to;
  const left = back ? along + from.long : all - along - from.long;
  return {
    how,
    isCut,
    heading,
    below: Math.max(0, (dy > 0 ? line - along : along) - h / 2),
    door: door && { ...door, shut: doorShut(left) },
  };
}

/** As far as the middle of a line on which a message gets lost; where the line is cut, to its gap. */
function lengthToLoss(way, w, h, isCut) {
  if (!isCut) return lengthOf(way) / 2;
  const [x0, y0] = way[0];
  const [x1, y1] = way.at(-1);
  const size = Math.abs(x1 - x0) > Math.abs(y1 - y0) ? w : h;
  return Math.max(20, lengthOf(way) / 2 - size / 2 - 24);
}

/** The point `d` px behind the place a message starts from: out of the one thing, along the line, into the other. */
function pointOnRide(d, from, way, to) {
  const line = lengthOf(way);
  if (d < from.long) {
    if (from.path) return pointAt(from.path, from.long - d).slice(0, 2);
    return mixPoints(from.at, way[0], d / Math.max(from.long, 1e-6));
  }
  if (d > from.long + line) {
    const past = d - from.long - line;
    if (to.path) return pointAt(to.path, past).slice(0, 2);
    return mixPoints(way.at(-1), to.at, past / Math.max(to.long, 1e-6));
  }
  return pointAt(way, d - from.long).slice(0, 2);
}

/** How far it is from the tip of the line to the place inside a thing, 0 to 1. */
function depthInside(d, from, line, to) {
  if (d < from.long) return 1 - d / from.long;
  if (d > from.long + line && to.long > 0) return (d - from.long - line) / to.long;
  return 0;
}

/** At the side of a thing a message is never cut off: as it comes out it grows there at once, as it goes in it shrinks, and between two things that stand close together it is as large as there is room. So all of its word can be seen from first to last. */
function shrunkToRoom(edges, at, w, h) {
  let k = 1;
  const room = [
    [-Infinity, Infinity],
    [-Infinity, Infinity],
  ];
  const half = [w / 2, h / 2];
  const beside = [...at];
  for (const { flat, sign, px, grows } of edges) {
    const axis = flat ? 0 : 1;
    const out = 1 + ((px - at[axis]) * sign - half[axis]) / grows;
    room[axis][sign > 0 ? 1 : 0] = px;
    if (out < 1) {
      k = Math.min(k, Math.sqrt(Math.max(0, out)));
      beside[axis] = sign * Infinity;
    }
  }
  room.forEach(([from, to], axis) => {
    k = Math.min(k, Math.max(0, to - from) / (2 * half[axis]));
  });
  const seen = k >= LEAST_SCALE;
  k = Math.max(k, 0.01);
  const inRoom = (v, axis) =>
    clamp(v, room[axis][0] + half[axis] * k, room[axis][1] - half[axis] * k);
  return { k, seen, at: beside.map(inRoom) };
}

/** Whether a message is level with the thing behind whose side it goes: on a way that turns round beside it, nothing hides it further on. */
const isLevelWith = ({ flat, r }, [x, y], w, h) =>
  flat ? y - h / 2 < r.y + r.h && y + h / 2 > r.y : x - w / 2 < r.x + r.w && x + w / 2 > r.x;
