// How the cells lie: in how many columns, and how large.

import { clamp, mix, smooth } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { centred } from '../shared/order.js';
import { areGroups, layoutOf } from './groups.js';
import { columnsFor, edgeOf, NAMED_PX } from './size.js';

export function columnsOf(s) {
  return s.columns ?? columnsFor(Math.max(1, s.kids.length));
}

/** When the cells that are there at this moment came together. */
const sinceNow = (cells) => cells.members.keys.findLast(({ t }) => t <= clock.t)?.t ?? -Infinity;

/**
 * The block of squares that these make in the middle of its room; `since`: when they came
 * together. `filled` is `wide` without the places that `columns` keeps free in its only row: those
 * wait for others to come, until .keep() leaves some, which stand in the middle.
 */
export function blockOf(cells, s, { length }, since = sinceNow(cells)) {
  const groups = areGroups(cells, s) ? layoutOf(cells, s, length) : null;
  const columns = groups?.room ?? s.columns ?? columnsFor(Math.max(1, length));
  const rows = groups?.high ?? Math.ceil(Math.max(1, length) / columns);
  const asked = NAMED_PX[s.size] ?? edgeOf(cells);
  const one = Math.min(s.w / columns, s.h / rows, asked, sizeLimitAt(cells, clock.t));
  const filled = groups ? one * columns : one * Math.min(columns, Math.max(1, length));
  return {
    columns,
    one,
    left: (s.w - (centred(cells, since) ? filled : one * columns)) / 2,
    top: (s.h - one * rows) / 2,
    wide: one * columns,
    filled,
    high: one * rows,
  };
}

/** The size that all cells seen beside these can have. */
function sizeLimitAt(cells, t) {
  let cap = Infinity;
  for (const change of cells.sizeChanges ?? []) {
    if (change.t > t) break;
    const p = change.d ? smooth(clamp((t - change.t) / change.d)) : 1;
    cap = p >= 1 || !Number.isFinite(cap) ? change.one : mix(cap, change.one, p);
  }
  return cap;
}
