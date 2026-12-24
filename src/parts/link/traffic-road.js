// The road of the marks over all legs of a link, and where each mark is on it at a second.

import { clamp, mix, smooth } from '../../part/index.js';
import { STRUCK_S } from '../shared/contact.js';
import { shareLeft } from '../shared/failed-message.js';
import { CLEAR, lengthOf } from '../shared/way-geometry.js';
import { fatesOn, placeOf, waitingAt } from './fates.js';
import { sizeOfMarks, USUAL_PX } from './traffic.js';

/** What is lost at a gap goes in so many seconds. */
const CUT_S = 0.35;
/** What is lost with a thing goes from that backwards, one so long after the other. */
const NEXT_GOES_S = 0.03;
const LAST_GOES_S = 0.15;
/** A message comes, and the marks beside it pale. */
const PALES_S = 0.25;
/** How much is seen of the marks while a message is on the same line. */
const BESIDE_MESSAGE = 0.25;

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
  const all = fatesOn(link, road);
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

/**
 * One that was lost `u` seconds ago, and what is left of it. What is struck stops where it
 * is, stands as long as the blow and goes from the thing backwards; what is refused falls.
 */
function whenLost({ how, at: px }, u, road, size) {
  if (how === 'refused') return { px, isLost: true, falls: u, seen: shareLeft(u) };
  const places = Math.max(0, (placeOf(0, road, size) - px) / size.slot);
  const { stands, goes } =
    how === 'struck'
      ? {
          stands: STRUCK_S.stands + Math.min(places * NEXT_GOES_S, LAST_GOES_S),
          goes: STRUCK_S.goes,
        }
      : { stands: 0, goes: CUT_S };
  return { px, isLost: true, seen: 1 - smooth(clamp((u - stands) / goes)) };
}

/**
 * Where the middle of each mark is at this frame, in px of the road: { px, seen, from }. `isLost`: it
 * goes no further, `falls`: for so many seconds.
 */
export function marksAt(link, road, t) {
  const size = sizeOfMarks(link.traffic);
  const marks = [];
  let ahead = 0; // how many places are taken before the next one, one that goes in in part
  for (const one of fatesOn(link, road)) {
    const { from, stands, begins, lost } = one;
    if (from > t) break;
    const gone = (t - from) * size.pace;
    if (lost <= t) {
      marks.push({ from, ...whenLost(one, t - lost, road, size) });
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
