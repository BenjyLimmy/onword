// Compares places on the screen, each { x, y, w, h } in px.
import { bottom, right } from './probe.js';

/** The place of a text or a shape that is read off the screen. */
export const placeOf = ({ x0, y0, x1, y1 }) => ({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });

/** How far two places lie on each other, across and down; below 0 it is the gap between them. */
export const overlap = (a, b) => ({
  across: Math.min(right(a), right(b)) - Math.max(a.x, b.x),
  down: Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y),
});

/** The smaller of the two, or 0 where the places are apart. */
export const overlapPx = (a, b) => {
  const { across, down } = overlap(a, b);
  return Math.max(0, Math.min(across, down));
};
