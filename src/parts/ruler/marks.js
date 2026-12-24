// The numbers under the line.
import { clamp, smooth } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { roundTicks } from '../shared/round-ticks.js';
import { clockTicks, isClockTime, placeOf, writePlace } from './places.js';

/** [[place, words], ...] from one place to another; `ticks` is what the author asks for. */
function numbersOf(ruler, ticks, from, to) {
  const said = (place) => [place, writePlace(ruler, place)];
  if (ticks === false) return [];
  if (Array.isArray(ticks)) return ticks.map((v) => said(placeOf(v)));
  if (ticks) {
    return Object.entries(ticks).map(([key, words]) => [
      isClockTime(key) ? placeOf(key) : Number(key),
      String(words),
    ]);
  }
  return (ruler.clocked ? clockTicks(from, to) : roundTicks(from, to)).map(said);
}

export const markVerbs = {
  /** When its range changed last, and how far that has come. */
  zoomNow() {
    const { from, to } = this.tracks;
    const times = [...from.keys, ...to.keys].map((key) => key.t);
    const t = Math.max(...times.filter((time) => time <= clock.t));
    return { t, p: Number.isFinite(t) ? clamp((clock.t - t) / 0.8) : 1 };
  },
};

/**
 * What stands under the line now, as { list, alpha, last
 * }; while it zooms the old ones go as the new ones come.
 */
export function marksNow(ruler, s) {
  const { from, to } = ruler.tracks;
  const marksAt = (time) => {
    const list = numbersOf(ruler, s.ticks, from.target(time), to.target(time));
    return { list, last: list.at(-1)?.[0] };
  };
  const { t, p: share } = ruler.zoomNow();
  const p = smooth(share);
  const after = marksAt(clock.t);
  if (p >= 1) return [{ ...after, alpha: 1 }];
  const before = marksAt(t - 1e-6);
  const had = new Set(before.list.map(([place]) => place));
  const have = new Set(after.list.map(([place]) => place));
  const { last } = p > 0.5 ? after : before;
  return [
    { list: after.list.filter(([place]) => had.has(place)), last, alpha: 1 },
    { ...after, list: after.list.filter(([place]) => !had.has(place)), alpha: p },
    { ...before, list: before.list.filter(([place]) => !have.has(place)), alpha: 1 - p },
  ];
}
