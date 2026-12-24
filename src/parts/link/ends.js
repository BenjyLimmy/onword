// The box and the side point at an end of a line.

import { clamp, mix, rig } from '../../part/index.js';
import { outerFramedPart } from '../shared/homes.js';

export const SIDES = { right: [1, 0], left: [-1, 0], top: [0, -1], bottom: [0, 1] };
/** A line at one of these sides runs level there. */
export const isFlatSide = (side) => side === 'left' || side === 'right';

/** `r` is the thing itself, `box` what a line has to stay clear of: its label, what it holds, the part round it. In a folded frame the line ends at that. */
export function endOf(node, at) {
  const holder = outerFramedPart(node);
  const [, frame, folded] = rig.film.behind(node);
  const end = { node, r: at.of(node), box: at.outline(holder), piece: holder !== node };
  if (!frame) return end;
  const outer = at.outline(frame);
  const towardsFrame = (box) =>
    Object.fromEntries(['x', 'y', 'w', 'h'].map((key) => [key, mix(box[key], outer[key], folded)]));
  return { ...end, r: towardsFrame(end.r), box: towardsFrame(end.box) };
}

/** The middle of one side, moved along it by `shift`. */
export function sidePoint({ r, box }, side, shift = 0, clear = 0) {
  const [x, y] = SIDES[side];
  const slide = (from, size) => {
    const corner = Math.min(14, size / 2);
    return clamp(from + size / 2 + shift, from + corner, from + size - corner);
  };
  return x
    ? [x > 0 ? box.x + box.w + clear : box.x - clear, slide(r.y, r.h)]
    : [slide(r.x, r.w), y > 0 ? box.y + box.h + clear : box.y - clear];
}

/** Where two things face each other with room to spare, a straight line fits: in the middle of the smaller one if it can. Near a corner it would look like a miss. */
export function facingLevel(a, b, flat) {
  const [from, long] = flat ? ['y', 'h'] : ['x', 'w'];
  const middleOf = (r) => r[from] + r[long] / 2;
  const lo = Math.max(a[from], b[from]);
  const hi = Math.min(a[from] + a[long], b[from] + b[long]);
  if (hi - lo < Math.min(34, a[long] * 0.6, b[long] * 0.6)) return null;
  const [small, large] = a[long] <= b[long] ? [a, b] : [b, a];
  const isInLine = Math.abs(middleOf(small) - middleOf(large)) < 2;
  const level = isInLine ? middleOf(large) : clamp(middleOf(small), lo + 16, hi - 16);
  const isOffCorner = (r) =>
    Math.abs(level - r[from] - r[long] / 2) <= Math.max(0.3 * r[long], r[long] / 2 - 90);
  return isOffCorner(a) && isOffCorner(b) ? level : null;
}
