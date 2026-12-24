// When each of the cells that are added comes.
import { rig, smooth } from '../../part/index.js';
import { CROWD_FACTOR, spotsOf } from './spots.js';

/** Seconds until the first new cells come: those that are there are on their way then. */
export const ARRIVAL_DELAY = 0.3;
/** More than this come at the pace at which a number counts. */
const COUNTED_ABOVE = 12;

/** Which share of the time a smooth motion needs for a share of the way. */
function timeForShare(share) {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 18; i++) {
    const middle = (low + high) / 2;
    if (smooth(middle) < share) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return high;
}

/**
 * The new ones of a crowd in the order in which they come: from the few that were there outwards.
 */
function outwards(node, more, few) {
  const spots = spotsOf(node, node.now);
  const start = few.map((kid) => spots.get(kid));
  const distance = (kid) => {
    const [x, y] = spots.get(kid);
    return Math.min(...start.map(([x0, y0]) => Math.hypot(x0 - x, y0 - y)), Infinity);
  };
  return [...more].sort((a, b) => distance(a) - distance(b));
}

/** The one cell comes at t. */
function comeAt(cell, t) {
  const coming = cell.seen.keys.find((key) => key.d);
  if (!coming) return;
  coming.t = t;
  coming.d = 0.3;
  for (const key of cell.seen.keys) {
    if (key !== coming && key.to === 0 && !key.d) key.t = Math.min(key.t, t);
  }
  const home = cell.homes.at(-1);
  if (home && !home.d) home.t = Math.min(home.t, t);
}

/**
 * Lets the new ones come once the label and the others have made
 * room; many come as fast as a number() counts that is told the same.
 */
export function spreadArrivals(node, more, few) {
  const { film } = rig;
  const isCrowd = few.length > 0 && node.kids.length >= CROWD_FACTOR * few.length;
  const row = isCrowd ? outwards(node, more, few) : more;
  const lasts = film ? Math.max(0, film.long(film.t) - ARRIVAL_DELAY - 0.4) : 0;
  row.forEach((cell, i) => {
    // it comes out of a message, which has a way to go while there is room made
    if (film?.flights.some(({ to }) => to === cell)) return;
    for (const key of cell.seen.keys) {
      if (key.d) key.t += ARRIVAL_DELAY;
    }
    if (row.length > COUNTED_ABOVE && film && !film.still) {
      comeAt(cell, film.t + ARRIVAL_DELAY + lasts * timeForShare((i + 1) / row.length));
    }
  });
}
