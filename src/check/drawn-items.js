// What is drawn at a moment, as items with a box: { kind, x0, y0, x1, y1, alpha, ... }.
import { inspect } from '../draw/index.js';

/** The items of one entry of film.drawn(t). */
export const itemsOf = ({ op, window }) => (op ? inspect([op], window) : []);

export const hasLetters = (text) => /[\p{L}\p{N}]/u.test(text);

/** Whether what lies under it cannot be seen. */
export const isSolid = ({ kind, fill, alpha }) =>
  (kind === 'rect' || kind === 'circle' || kind === 'path') &&
  typeof fill === 'string' &&
  !fill.includes('/') &&
  alpha > 0.6;

/** The box round all of them. */
export const boundsOf = (boxes) => ({
  x0: Math.min(...boxes.map((b) => b.x0)),
  y0: Math.min(...boxes.map((b) => b.y0)),
  x1: Math.max(...boxes.map((b) => b.x1)),
  y1: Math.max(...boxes.map((b) => b.y1)),
});

/** Width and height of what two boxes have in common; one of the two is negative when they are apart. */
export const commonOf = (a, b) => [
  Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0),
  Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0),
];

/** How much of `box` lies in `cover`, from 0 to 1. */
export function shareIn(cover, box) {
  const [w, h] = commonOf(cover, box);
  const area = (box.x1 - box.x0) * (box.y1 - box.y0);
  return (Math.max(0, w) * Math.max(0, h)) / Math.max(area, 1);
}
