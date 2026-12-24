// Traffic: marks that set out along a link at so many a second, and the line of those that wait at
// its end when the thing there takes fewer than come. All of it is worked out from what the film
// wrote down, so a frame depends on its second only. How it looks stands in traffic-drawing.js.

import { clamp, mix, rig, smooth } from '../../part/index.js';
import { Track } from '../../time/index.js';
import { STRUCK_S } from '../shared/contact.js';
import { CLEAR, lengthOf } from '../shared/way-geometry.js';

/**
 * The sizes of a mark. `px`: its side; `slot`: from one that waits to the next; `pace`: px a second,
 * an eye goes along with it at ease; `front`: from the first that waits to the thing at the end;
 * `road`: how broad its road is, where it has one in place of the line.
 */
const SIZES = {
  s: { px: 22, slot: 30, pace: 240, front: 46 },
  m: { px: 40, slot: 47, pace: 300, front: 8, road: 56 },
  l: { px: 56, slot: 65, pace: 360, front: 10, road: 74 },
};
export const SIZE_NAMES = Object.keys(SIZES);
/** So long before the film begins its first traffic set out, so that the line is not empty then. */
const EARLIER_S = 8;
/** The step in which the times at which they set out are looked for. */
const LOOK_S = 0.05;
const LOST_S = 0.35;
/** A message comes, and the marks beside it pale. */
const PALES_S = 0.25;
/** Half of the gap in a line that is cut. */
export const GAP_PX = 30;
/** The road of a link before the layout knows how long it is. */
const USUAL_PX = 400;
const USUAL_ROAD = { all: USUAL_PX, last: USUAL_PX, gapAt: USUAL_PX / 2 };
/** How much is seen of the marks while a message is on the same line. */
const BESIDE_MESSAGE = 0.25;

/**
 * The size of the marks on a link, one for the whole film: small beside something else, and large on
 * a road where the thing at the end takes only so many, because then the line is what one looks at.
 */
export const sizeOfMarks = ({ size, served = [] } = {}) =>
  SIZES[size ?? (served.some(({ rate }) => rate < Infinity) ? 'm' : 's')];

/** More of them a second would touch each other on their way. */
export const mostASecond = ({ pace, slot }) => Math.floor(pace / slot);

/** What the film says of the traffic on a link: how many set out, who takes them, their colours. */
const newTraffic = () => ({ sent: new Track(0), served: [], hues: [], rate: 0, known: new Map() });

/** The traffic of a link as it would be with these: for a look before it is written down. */
export const withMore = (traffic, { size, served }) => ({
  size: size ?? traffic?.size,
  served: [
    ...(traffic?.served ?? []),
    ...(served === undefined ? [] : [{ rate: served ?? Infinity }]),
  ],
});

/** Writes down a new rate from t on. `served`: how many a second are taken at the end; null: all. */
export function writeTraffic(link, { t, turn, rate, served, hue, size }) {
  link.traffic ??= newTraffic();
  const { traffic } = link;
  const from = rig.film.still ? t - EARLIER_S : t;
  traffic.sent.flow(from, turn, rate);
  if (served !== undefined) {
    // before the film nobody had to wait yet
    const before = traffic.served.filter((x) => x.t < t);
    traffic.served = [...before, { t, rate: served ?? Infinity }];
  }
  traffic.hues.push({ t: from, hue });
  traffic.rate = rate;
  traffic.size = size ?? traffic.size;
  traffic.known.clear();
}

const lastBefore = (list, t) => list.findLast((x) => x.t <= t);

/** When each of them sets out, up to a second of the film. */
function timesOfSetting({ sent }, until) {
  const [first] = sent.keys;
  const times = [];
  if (!first) return times;
  let before = sent.at(first.t);
  let next = Math.floor(before) + (before % 1 ? 1 : 0);
  for (let t = first.t; t < until; t += LOOK_S) {
    const now = sent.at(t + LOOK_S);
    for (; next < now; next++) times.push(t + (LOOK_S * (next - before)) / (now - before));
    before = now;
  }
  return times;
}

/** When the work on one that begins at t is done, at the rates of the thing that does it. */
function workDone(served, t) {
  let left = 1;
  let at = t;
  let rate = lastBefore(served, t)?.rate ?? Infinity;
  for (const next of served.filter((x) => x.t > t)) {
    const seconds = next.t - at;
    if (left / rate <= seconds) break;
    left -= rate * seconds;
    at = next.t;
    rate = next.rate;
  }
  return at + left / rate;
}

/** It is out, or only an outline is left of it. */
const isGone = ({ tracks: { out, state } }, t) =>
  (out?.at(t) ?? 0) > 0.5 || state?.target(t) === 'ghost';

/** The first moment between two at which a part is gone, or null. */
function goneBetween(node, from, to) {
  if (isGone(node, from)) return from;
  const { out, state } = node.tracks;
  const goes = [
    ...(out?.keys.filter((k) => k.to) ?? []),
    ...(state?.keys.filter((k) => k.to === 'ghost') ?? []),
  ];
  const moments = goes.map(({ t }) => t).filter((t) => t > from && t <= to);
  return moments.length ? Math.min(...moments) : null;
}

/** When the film is over, or how far it is written down. */
const horizon = ({ duration, t }) => (duration ?? t) + LOOK_S;

/** How many of those before it are still in the line at t. */
function countAhead(all, one, t) {
  let ahead = 0;
  for (let i = all.indexOf(one) - 1; i >= 0; i--) {
    const { begins, lost } = all[i];
    if (begins <= t) break;
    if (lost > t) ahead += 1;
  }
  return ahead;
}

/** Where the middle of one stands that has so many before it, in px of the road. */
const placeOf = (ahead, road, size) => road.all - size.px - size.front - ahead * size.slot;

/** When it comes to the end of the line, which goes on while it is on its way. */
function timeOfStanding(all, one, road, size) {
  let t = one.from;
  for (let before = -Infinity; t > before; ) {
    before = t;
    t = one.from + Math.max(0, placeOf(countAhead(all, one, t), road, size)) / size.pace;
  }
  return t;
}

/**
 * All that ever set out on this link: { from, arrives, stands, begins, lost, ahead }. `arrives`: at
 * the first place of the line; `stands`: when it comes to the end of the line; `begins`: when it is
 * taken in; `lost`: when it gets lost instead, because the line is cut or nobody is there, and how
 * many were `ahead` of it then.
 */
function allOf(link, road) {
  const { film } = rig;
  const { traffic, ends } = link;
  const size = sizeOfMarks(traffic);
  const key = `${Math.round(road.all / 10)} ${Math.round(horizon(film) * 20)}`;
  const known = traffic.known.get(key);
  if (known) return known;
  const [sender, goal] = [ends[0], ends.at(-1)];
  const all = [];
  let free = -Infinity; // when the thing at the end can take the next one
  let emptied = Infinity; // when all that waited got lost
  for (const from of timesOfSetting(traffic, horizon(film))) {
    if (isGone(sender, from)) continue;
    const arrives = from + placeOf(0, road, size) / size.pace;
    const atGap = from + (road.gapAt - GAP_PX - size.px / 2) / size.pace;
    const one = { from, arrives, stands: Infinity, begins: Infinity, lost: Infinity };
    all.push(one);
    if (link.tracks.broken.at(atGap) > 0.5) {
      one.lost = atGap;
      continue;
    }
    let begins = Math.max(arrives, free);
    if (begins > arrives + 0.01) one.stands = timeOfStanding(all, one, road, size);
    if (Math.min(one.stands, arrives) > emptied) {
      emptied = Infinity;
      begins = arrives;
      one.stands = Infinity;
    }
    free = workDone(traffic.served, begins);
    const lost = goneBetween(goal, Math.min(one.stands, arrives), begins);
    if (lost === null) {
      one.begins = begins;
      continue;
    }
    one.ahead = countAhead(all, one, lost - 0.001);
    one.lost = lost;
    emptied = Math.min(emptied, lost);
  }
  traffic.known.set(key, all);
  return all;
}

const isWaiting = ({ stands, begins, lost }, t) => stands <= t && begins > t && lost > t;

/** How many wait at the end of the link at t. */
export function waitingAt(link, t, road = USUAL_ROAD) {
  if (!link.traffic) return 0;
  const { length } = allOf(link, road).filter((one) => isWaiting(one, t));
  return length;
}

/** The px that the longest line of those that wait takes, with one place for the next. */
export function roomForWaiting(link) {
  if (!link.traffic) return 0;
  const { slot, front } = sizeOfMarks(link.traffic);
  let px = USUAL_PX;
  // on a longer line more stand before its end
  for (let i = 0; i < 3; i++) {
    const most = mostWaiting(link, { all: px, last: px, gapAt: px / 2 });
    if (!most) return 0;
    px = Math.max(USUAL_PX, front + (most + 1) * slot);
  }
  return px;
}

function mostWaiting(link, road) {
  const all = allOf(link, road);
  all.most ??= Math.max(0, ...all.map(({ stands }) => waitingAt(link, stands, road)));
  return all.most;
}

const directionOf = ([x0, y0], [x1, y1]) => {
  const long = Math.hypot(x1 - x0, y1 - y0) || 1;
  return [(x1 - x0) / long, (y1 - y0) / long];
};

/** More room than this between a way and its thing is no gap: the way bends just then. */
const MOST_GAP_PX = 30;

/** A way of a link, on to the borders of its two things: a line keeps clear of them, a mark goes in. */
function toBorders(way, gaps = [CLEAR, CLEAR]) {
  const [before, behind] = gaps.map((gap) => Math.min(gap, MOST_GAP_PX));
  const [dx, dy] = directionOf(way[0], way[1]);
  const [ex, ey] = directionOf(way.at(-2), way.at(-1));
  const [[x, y], [u, v]] = [way[0], way.at(-1)];
  return [[x - dx * before, y - dy * before], ...way, [u + ex * behind, v + ey * behind]];
}

/**
 * The road of the marks over all legs of a link: { legs, all, last, gapAt }. Every leg is as much
 * longer as a mark is, half of it inside the thing on either side, where it is not seen. `gapAt`:
 * the middle of the leg with the words, where a cut line has its gap; `last`: how long the last leg is.
 */
export function roadOf({ ways, gaps, leg: cut = 0 }, { px }) {
  let from = 0;
  const legs = ways.map((way, i) => {
    const line = toBorders(way, gaps?.[i]);
    const leg = { way: line, long: lengthOf(line), from };
    from += leg.long + px;
    return leg;
  });
  const middle = legs[cut] ?? legs[0];
  return { legs, all: from, last: legs.at(-1).long, gapAt: middle.from + (middle.long + px) / 2 };
}

/** How many can wait on a road. */
export function placesOn(link) {
  const size = sizeOfMarks(link.traffic);
  const { last } = roadOf(link.s, size);
  return Math.floor((last - size.front) / size.slot);
}

/** How much of the marks is seen: they make way for a message on the same line. */
export function besideMessage({ turns = [] }, t) {
  const near = turns.map(({ t: from, until }) => {
    const come = smooth(clamp((t - from) / PALES_S));
    return come * (1 - smooth(clamp((t - until) / PALES_S)));
  });
  return mix(1, BESIDE_MESSAGE, Math.max(0, ...near));
}

/** Where the middle of each mark is at this frame, in px of the road: { px, seen, from }. */
export function marksAt(link, road, t) {
  const size = sizeOfMarks(link.traffic);
  const marks = [];
  let ahead = 0; // how many places are taken before the next one, one that goes in in part
  for (const one of allOf(link, road)) {
    const { from, stands, begins, lost } = one;
    if (from > t) break;
    const gone = (Math.min(t, lost) - from) * size.pace;
    if (lost <= t) {
      // it stays where it was and pales
      const place = stands < Infinity ? placeOf(one.ahead, road, size) : road.all;
      // what waited stands as long as the blow that ended the thing before it
      const { stands: still, goes } = stands < lost ? STRUCK_S : { stands: 0, goes: LOST_S };
      const seen = 1 - smooth(clamp((t - lost - still) / goes));
      marks.push({ px: Math.min(gone, place), seen, from });
    } else if (begins <= t) {
      const further = (t - begins) * size.pace;
      marks.push({ px: placeOf(0, road, size) + further, seen: 1, from });
      if (stands < Infinity) ahead += 1 - clamp(further / size.slot);
    } else {
      marks.push({ px: Math.min(gone, placeOf(ahead, road, size)), seen: 1, from });
      if (stands < Infinity) ahead += 1;
    }
  }
  return marks.filter(({ px, seen }) => px > 0 && px < road.all && seen > 0);
}

/** The colour of the marks that set out at t. */
export const hueAt = ({ hues }, t) => lastBefore(hues, t)?.hue;
