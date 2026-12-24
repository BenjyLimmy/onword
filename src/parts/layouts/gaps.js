// The room between things in a layout.

import { gapBetween } from '../../layout/index.js';
import { clamp } from '../../part/index.js';

export const GAP_PROP = { gap: ['fixed', 'normal'] };

export const total = (list) => list.reduce((a, b) => a + b, 0);

/** All that stand in this place, one after the other. */
export const nodesAt = (kid) => (kid.all ? kid.all.map((x) => x.node) : kid.node);

/** The gaps in a row (`wide`) or a column: { least, wish }. */
export const gapsBetween = (s, wide) =>
  s.kids.slice(1).map((kid, i) => gapBetween(nodesAt(s.kids[i]), nodesAt(kid), wide, s.gap));

/** The gaps where there is `spare` room for more than they need. */
export function widenedGaps(gaps, spare) {
  const more = total(gaps.map((g) => g.wish - g.least));
  const p = more ? clamp(spare / more) : 0;
  return gaps.map((g) => g.least + (g.wish - g.least) * p);
}
