// When what comes into a picture begins to be seen, and what leaves it is gone.
import { CAPTION, captionScale, captionSide } from '../layout/index.js';
import { amount } from '../time/index.js';
import { crossBetweenLists } from './card-ways.js';
import { clearWays } from './detours.js';
import { timeEntrances } from './entrances.js';
import { followNeighbours, sweepAway } from './leavers.js';

/**
 * What leaves goes along with the neighbours it stood among, and what enters begins as soon as its
 * place is free: nothing is ever drawn into something else.
 */
export function arrivals(film, view) {
  const whole = (n) => withLabel(n, view.extent(n));
  sweepAway(film, view);
  followNeighbours(film, view);
  clearWays(film, { ...view, whole });
  film.titles = undefined; // these are measured once everything has its times
  crossBetweenLists(film, view);
  timeEntrances(film, { ...view, whole });
}

function withLabel(node, r) {
  if (node.def.ownLabel || !r.k) return r;
  const { label } = node.read();
  const high = label ? amount(label) * CAPTION.high * captionScale(node) * r.k : 0;
  if (!high) return r;
  const more = Math.max(0, (node.naturalSize?.pad.wide ?? 0) - r.w);
  return {
    ...r,
    x: r.x - (more / 2) * r.k,
    w: r.w + more,
    y: captionSide(node) === 'top' ? r.y - high : r.y,
    h: r.h + high / r.k,
  };
}
