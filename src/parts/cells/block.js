// How the cells lie: in how many columns, and how large.

import { clamp, mix, smooth } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { columnsFor, edgeOf, NAMED_PX } from './size.js';

export function columnsOf(s) {
  return s.columns ?? columnsFor(Math.max(1, s.kids.length));
}

/** The block of squares that these make in the middle of its room. */
export function blockOf(cells, s, { length }) {
  const columns = s.columns ?? columnsFor(Math.max(1, length));
  const rows = Math.ceil(Math.max(1, length) / columns);
  const asked = NAMED_PX[s.size] ?? edgeOf(cells);
  const one = Math.min(s.w / columns, s.h / rows, asked, sizeLimitAt(cells, clock.t));
  return {
    columns,
    one,
    left: (s.w - one * columns) / 2,
    top: (s.h - one * rows) / 2,
    wide: one * columns,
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
