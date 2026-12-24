// Where a message is while it comes out of one thing, travels, and goes into another.

import { clamp, mix, smooth } from '../../part/index.js';
import { placeAfterContact } from './contact.js';
import { doorShut } from './failed-message.js';
import { landingPlace, pathToAim, placeAtDoor } from './landing.js';
import { lengthOf, pointAt, wayBetween } from './way-geometry.js';

/** What gets lost comes so far out at least. */
const MOST_GROWTH_PX = 60;
/** In so many px of its way a message comes out of a thing that cannot hide it. */
const APPEARS_PX = 60;
/** One that gets lost ends in the middle of the line: it goes there in this share of the leg. */
const SHARE_TO_LOSS = 0.35;

const mixPoints = (a, b, p) => [mix(a[0], b[0], p), mix(a[1], b[1], p)];

/**
 * Where a message is while it goes from `stops[i]` to the next one (p 0 to 1), or through that one (1 to 2). It comes out of the one and goes into the other in its whole size:
 * `hides` are the sides behind which it is not seen. On its last leg it stops where its front meets the thing; `into`: seconds since then.
 */
export function messagePlace(m, up, legs, i, p, w, h, into = 0) {
  const ride = { m, up, legs, w, h };
  m.there = 1;
  m.failure = null;
  if (p > 1) return { ...placeInStop(ride, i, p - 1), k: 1 };
  const { goal, ...place } = placeOnLine(ride, i, p);
  if (!(into > 0) || m.fails) {
    m.metAt = goal;
    return { ...place, k: 1 };
  }
  // a part has stood before the thing until now
  const inside = m.load ? { ...arrival(ride, i, true), front: goal.front } : goal;
  const { share, ...arrived } = placeAfterContact(m, inside, ride, up, into);
  m.there = share;
  return arrived;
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
function arrival(ride, i, goesIn = false) {
  const { m, legs } = ride;
  const way = legs[i];
  const [x, y, dx, dy] = pointAt(way, lengthOf(way));
  const isLast = i === legs.length - 1;
  return placeAtStop(ride, i + 1, way, false, [x, y], [dx, dy], {
    outside: isLast && !goesIn && !!(m.load || m.handed),
    clear: isLast && !!m.sides?.[1],
  });
}

function placeAtStop({ m, up, w, h }, j, way, turned, tip, dir, { outside, clear }) {
  const node = m.stops[j];
  if (m.fails?.how === 'refused' && j === m.fails.leg + 1)
    return placeAtDoor(node, up, tip, dir, w, h);
  const isGoal = m.goal?.stop === j && !outside;
  return (
    (isGoal && pathToAim(m, node, up, way, turned, dir, w, h)) ||
    landingPlace(m, node, up, tip, dir, w, h, outside, clear)
  );
}

/** The way from the tip of a line to the place inside a thing, and not only to its side. */
function allTheWay(place, [x, y, ...dir], sense) {
  const { at, front, path } = place;
  const [dx, dy] = dir.map((v) => v * sense);
  if (path) {
    const whole = [...path, at];
    return { ...place, path: whole, long: lengthOf(whole) };
  }
  const deep = (at[0] - front[0]) * dx + (at[1] - front[1]) * dy;
  const long = place.long + deep;
  return { ...place, long: long < 0 ? long : Math.max(long, Math.hypot(at[0] - x, at[1] - y)) };
}

/** Inside the thing between leg i and the next. */
function placeInStop(ride, i, p) {
  const from = arrival(ride, i);
  const to = departure(ride, Math.min(i + 1, ride.legs.length - 1));
  if (from.edge || to.edge) ride.m.there = 0;
  return { at: mixPoints(from.at, to.at, p), hides: [] };
}

function placeOnLine(ride, i, p) {
  const { m, legs, w, h } = ride;
  const whole = legs[i];
  const fails = m.fails?.leg === i ? m.fails : null;
  const isLost = fails?.how === 'lost';
  const stop = isLost ? lengthToLoss(whole, w, h, fails.isCut) : lengthOf(whole);
  const start = departure(ride, i);
  const goal = arrival(ride, i);
  const stopsAtFront = i === legs.length - 1 && !m.fails;
  const from = allTheWay(start, pointAt(whole, 0), -1);
  const to = stopsAtFront
    ? { ...goal, at: goal.front }
    : allTheWay(goal, pointAt(whole, lengthOf(whole)), 1);
  const way =
    from.cut || to.cut ? wayBetween(whole, from.cut ?? 0, lengthOf(whole) - (to.cut ?? 0)) : whole;
  const line = lengthOf(way);
  const all = from.long + line + to.long;
  let d = p * all;
  if (isLost) {
    // all of it comes out, also where the line is short
    const comesOut = Math.max(from.long + stop, Math.min(MOST_GROWTH_PX, stop / 3));
    d = Math.min(1, p / SHARE_TO_LOSS) * comesOut;
  }

  if (fails) m.failure = failureNow(ride, fails, way, d - from.long, { from, to, all });
  const at = pointOnRide(d, from, way, to);
  const isNearStart = d < from.long + line / 2;
  const inTurn = isNearStart ? [from, to] : [to, from];
  // only a straight line has both its ends before one's eyes
  const hides = (whole.length === 2 ? inTurn : inTurn.slice(0, 1))
    .map((place) => place.edge)
    .filter((edge) => edge && isLevelWith(edge, at, w, h));
  if (!from.edge && !from.stays) m.there = smooth(clamp(d / APPEARS_PX));
  if (!to.edge && !stopsAtFront && !m.fails) m.there *= smooth(clamp((all - d) / APPEARS_PX));
  // on a way that bends it is still on the way when it meets the thing
  const front = pointOnRide(all, from, way, to);
  return { at, hides, goal: { ...goal, front, speed: speedAtEnd(m, all) } };
}

/** px a second with which it comes to the end of a last leg of so many px. */
const speedAtEnd = ({ lastLeg }, px) => (1.2 * px) / Math.max(lastLeg ?? 0, 0.3);

/** What its fall depends on, `along` px on the line where a message fails: `heading`, `below` and the `door`, as they are used in failed-message.js. */
function failureNow({ h }, { how, isCut }, way, along, { from, to, all }) {
  const line = lengthOf(way);
  const [, , dx, dy] = pointAt(way, clamp(along, 0, line));
  const { door } = to;
  const left = all - along - from.long;
  return {
    how,
    isCut,
    heading: [dx, dy],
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

/** Whether a message is level with the thing behind whose side it goes: on a way that turns round beside it, nothing hides it further on. */
const isLevelWith = ({ flat, r }, [x, y], w, h) =>
  flat ? y - h / 2 < r.y + r.h && y + h / 2 > r.y : x - w / 2 < r.x + r.w && x + w / 2 > r.x;
