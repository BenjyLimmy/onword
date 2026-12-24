// Where a link is at one frame: its ways, the spot of its words, the end at which its arrowhead is.

import { clamp, mix, rig, smooth } from '../../part/index.js';
import {
  blend,
  CLEAR,
  grown,
  lengthOf,
  pointAt,
  straight,
  wayBetween,
} from '../shared/way-geometry.js';
import { endOf } from './ends.js';
import { bendProgress, goesRound, pathOf, START_PX } from './path.js';

/** Seconds in which the arrowhead goes to the other end. */
const TURN_S = 0.25;
const MIDDLE_SPOT = { f: 0.5, side: 1 };

/** Puts into `s` the `ways` of the legs, the `gaps` between them and their things, the `stops` at their ends, the `leg` with the words and their `spot`. Between two moments of the plan one way bends into the other. */
export function followPlan(link, s) {
  s.turn = arrowTurn(link, s.t);
  const kept = link.kept?.get(link.seen.keys[link.seen.indexBegun(s.t)]);
  if (kept) {
    Object.assign(s, kept);
    return;
  }
  const { plan = [] } = link;
  const i = plan.findLastIndex((moment) => moment.from <= s.t);
  const now = plan[i] ?? plan[0];
  const next = now && s.t > now.to ? plan[i + 1] : undefined;
  const p = next ? (s.t - now.to) / (next.from - now.to) : 0;
  const ends = link.ends.map((end) => endOf(end, s));
  s.ways = ends
    .slice(1)
    .map((end, leg) => pathNow(ends[leg], end, now?.legs[leg], next?.legs[leg], p));
  s.gaps = s.ways.map((way, leg) => [
    distanceTo(ends[leg].box, way[0]),
    distanceTo(ends[leg + 1].box, way.at(-1)),
  ]);
  s.stops = s.ways.flatMap((way) => [way[0], way.at(-1)]);
  s.leg = now?.leg ?? 0;
  placeSpot(s, now, next, p);
}

/** How far a point outside a box is from its border. */
function distanceTo({ x, y, w, h }, [px, py]) {
  return Math.hypot(Math.max(x - px, 0, px - x - w), Math.max(y - py, 0, py - y - h));
}

function pathNow(a, b, way, next, p) {
  if (!way) return straight(a.r, b.r, { boxA: a.box, boxB: b.box });
  const path = pathOf(way, a, b, way.lane);
  if (!next || p <= 0) return path;
  const bend = bendProgress(way, next, p);
  const bent = blend(path, pathOf(next, a, b, next.lane), bend);
  if (way.from === next.from && way.to === next.to) return bent;
  if (goesRound(way) || goesRound(next)) return outsideOf(bent, a, b);
  // the two pass round each other
  const unrest = Math.max(rig.film.unrest(a.node), rig.film.unrest(b.node));
  if (!unrest) return outsideOf(bent, a, b);
  const shift = mix(way.lane, next.lane, bend);
  return blend(bent, straight(a.r, b.r, { boxA: a.box, boxB: b.box, shift }), unrest);
}

/** Px from one look at a way to the next. */
const LOOK_PX = 2;

/** The stretch of a way between its two things: while it turns to other sides, its ends go along their borders and not through them. */
function outsideOf(path, a, b) {
  if (a.node === b.node) return path;
  const all = lengthOf(path);
  const looks = Array.from({ length: Math.ceil(all / LOOK_PX) }, (_, i) => i * LOOK_PX);
  const isIn = ({ box }, clear) => {
    const { x, y, w, h } = grown(box, clear - 1);
    return (l) => {
      const [px, py] = pointAt(path, l);
      return px > x && px < x + w && py > y && py < y + h;
    };
  };
  const from = (looks.findLast(isIn(a, START_PX)) ?? -LOOK_PX) + LOOK_PX;
  const to = looks.find((l) => l > from && isIn(b, CLEAR)(l)) ?? all;
  return to - from < LOOK_PX ? path : wayBetween(path, from, to);
}

/** The words glide along their line. To its other side they go and come, never through it: `clear` is how much of them is seen. */
function placeSpot(s, now, next, p) {
  const spot = now?.spot ?? MIDDLE_SPOT;
  const to = next?.spot ?? spot;
  const bend = next ? bendProgress(now.legs[s.leg], next.legs[s.leg], p) : 0;
  if (spot.side === to.side) {
    s.spot = { f: mix(spot.f, to.f, bend), side: spot.side };
    s.clear = 1;
  } else {
    s.spot = bend < 0.5 ? spot : to;
    s.clear = Math.abs(2 * bend - 1);
  }
}

/** 1 while its arrowhead is at its beginning: as long as a reply is on its way. It turns back under the end of that reply, as part of its landing: later it would look like news. At rest it says who asks whom. One that comes only for a reply has it there all the time. */
function arrowTurn({ turns = [] }, t) {
  const i = turns.findLastIndex((turn) => turn.t <= t);
  const now = turns[Math.max(i, 0)];
  if (!now?.back) return 0;
  if (now.whole) return 1;
  if (i < 0) return 0;
  const before = turns[i - 1];
  const next = turns[i + 1];
  // answers that follow each other keep it there
  const isThere = before?.back && now.t <= before.until + 1;
  const there = isThere ? 1 : smooth(clamp((t - now.t) / TURN_S));
  if (next?.back && next.t <= now.until + 1) return there;
  const end = Math.min(now.until, next?.t ?? Infinity);
  return there * (1 - smooth(clamp((t - end + TURN_S) / TURN_S)));
}
