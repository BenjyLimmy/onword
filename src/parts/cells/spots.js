// The column and the row of each cell.
import { clock } from '../../time/index.js';
import { columnsOf } from './block.js';
import { areGroups, layoutOf } from './groups.js';
import { columnsFor } from './size.js';

/** When there are so many times as many, they gather round the few that were there. */
export const CROWD_FACTOR = 4;

/** The spots of the few, moved to the middle of the block that the crowd makes. */
function inTheMiddle(few, spots, count, columns) {
  const wide = columnsFor(few.length);
  const right = Math.floor((columns - Math.min(wide, few.length)) / 2);
  const down = Math.floor((Math.ceil(count / columns) - Math.ceil(few.length / wide)) / 2);
  return new Map(
    few.map((kid) => {
      const [x, y] = spots.get(kid);
      return [kid, [x + right, y + down]];
    }),
  );
}

/** Gives each kid without a spot the first that is free, row by row. */
function fillUp(kids, kept, columns) {
  const spots = new Map(kept);
  const taken = new Set([...kept.values()].map((spot) => spot.join()));
  let next = 0;
  for (const kid of kids) {
    if (spots.has(kid)) continue;
    while (taken.has(`${next % columns},${Math.floor(next / columns)}`)) next++;
    spots.set(kid, [next % columns, Math.floor(next / columns)]);
    next++;
  }
  return spots;
}

/** In their groups, each counted from its left end. */
function inGroups(node, s) {
  const { groups, left } = layoutOf(node, s, s.kids.length);
  return new Map(
    s.kids.map(({ node: kid }, i) => {
      const { from, x, lie } = groups.findLast((group) => group.from <= i);
      const [column, row] = lie.spot(i - from);
      return [kid, [left + x + column, row]];
    }),
  );
}

/**
 * Map of kid to [column, row] at this moment. When
 * more come, those that are there keep to each other.
 */
export function spotsOf(node, s) {
  if (areGroups(node, s)) return inGroups(node, s);
  const { first, keys } = node.members;
  const lists = [first, ...keys.filter((key) => key.t <= clock.t).map((key) => key.to)];
  let spots = new Map();
  let had = [];
  for (const kids of lists) {
    const columns = columnsOf({ ...s, kids });
    const grows = had.length && kids.length > had.length && had.every((kid, i) => kid === kids[i]);
    const isCrowd = grows && !s.columns && kids.length >= CROWD_FACTOR * had.length;
    let kept = grows ? spots : new Map();
    if (isCrowd) kept = inTheMiddle(had, spots, kids.length, columns);
    spots = fillUp(kids, kept, columns);
    had = kids;
  }
  return spots;
}
