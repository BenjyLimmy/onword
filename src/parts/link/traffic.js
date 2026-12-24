// Traffic: marks that set out along a link at so many a second, and the line of those that wait at
// its end when the thing there takes fewer than come. This is what the film says of it; what becomes
// of each mark stands in fates.js, where it is in traffic-road.js, how it looks in traffic-drawing.js.

import { rig } from '../../part/index.js';
import { Track } from '../../time/index.js';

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
/** Half of the gap in a line that is cut. */
export const GAP_PX = 30;
/** The road of a link before the layout knows how long it is. */
export const USUAL_PX = 400;
export const USUAL_ROAD = { all: USUAL_PX, last: USUAL_PX, gapAt: USUAL_PX / 2 };

/**
 * The size of the marks on a link, one for the whole film: small beside something else, and large on
 * a road where the thing at the end takes only so many, because then the line is what one looks at.
 */
export const sizeOfMarks = ({ size, served = [] } = {}) =>
  SIZES[size ?? (served.some(({ rate }) => rate < Infinity) ? 'm' : 's')];

/** More of them a second would touch each other on their way. */
export const mostASecond = ({ pace, slot }) => Math.floor(pace / slot);

/** What the film says of the traffic on a link: how many set out, who takes them, their colours. */
const newTraffic = () => ({
  sent: new Track(0),
  served: [],
  refused: [],
  hues: [],
  rate: 0,
  known: new Map(),
});

/** The traffic of a link as it would be with these: for a look before it is written down. */
export const withMore = (traffic, { size, served }) => ({
  size: size ?? traffic?.size,
  served: [
    ...(traffic?.served ?? []),
    ...(served === undefined ? [] : [{ rate: served ?? Infinity }]),
  ],
});

/**
 * Writes down a new rate from t on. `served`: how many a second are taken at the end; null: all.
 * `refused`: whether they are refused there from now on.
 */
export function writeTraffic(link, { t, turn, rate, served, refused, hue, size }) {
  link.traffic ??= newTraffic();
  const { traffic } = link;
  const from = rig.film.still ? t - EARLIER_S : t;
  traffic.sent.flow(from, turn, rate);
  if (served !== undefined) {
    // before the film nobody had to wait yet
    const before = traffic.served.filter((x) => x.t < t);
    traffic.served = [...before, { t, rate: served ?? Infinity }];
  }
  if (refused !== undefined) traffic.refused.push({ t: from, on: refused, cue: rig.film.cue });
  traffic.hues.push({ t: from, hue });
  traffic.rate = rate;
  traffic.size = size ?? traffic.size;
  traffic.known.clear();
}

export const lastBefore = (list, t) => list.findLast((x) => x.t <= t);

/** The colour of the marks that set out at t. */
export const hueAt = ({ hues }, t) => lastBefore(hues, t)?.hue;
