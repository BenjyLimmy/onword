// Where a link is at one frame: its ways, the spot of its words, the end at which its arrowhead is.

import { clamp, mix, rig, smooth } from '../../part/index.js';
import { blend, straight } from '../shared/way-geometry.js';
import { endOf } from './ends.js';
import { bendProgress, goesRound, pathOf } from './path.js';

/** Seconds in which the arrowhead goes to the other end. */
const TURN_S = 0.25;
const MIDDLE_SPOT = { f: 0.5, side: 1 };

/** Puts into `s` the `ways` of the legs, the `stops` at their ends, the `leg` with the words and their `spot`. Between two moments of the plan one way bends into the other. */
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
  s.stops = s.ways.flatMap((way) => [way[0], way.at(-1)]);
  s.leg = now?.leg ?? 0;
  placeSpot(s, now, next, p);
}

function pathNow(a, b, way, next, p) {
  if (!way) return straight(a.r, b.r, { boxA: a.box, boxB: b.box });
  const path = pathOf(way, a, b, way.lane);
  if (!next || p <= 0) return path;
  const bend = bendProgress(way, next, p);
  const bent = blend(path, pathOf(next, a, b, next.lane), bend);
  const keepsSides = way.from === next.from && way.to === next.to;
  if (keepsSides || goesRound(way) || goesRound(next)) return bent;
  // the two pass round each other
  const unrest = Math.max(rig.film.unrest(a.node), rig.film.unrest(b.node));
  if (!unrest) return bent;
  const shift = mix(way.lane, next.lane, bend);
  return blend(bent, straight(a.r, b.r, { boxA: a.box, boxB: b.box, shift }), unrest);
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
