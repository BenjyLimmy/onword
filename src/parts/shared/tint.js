// The colour of a piece that may have none of its own, also half way between two colours.
import { mix } from '../../part/index.js';

/** f of a piece's own colour (null: none), also half way between two. */
export function tint(as, f) {
  if (!Array.isArray(as)) return f(as ?? null);
  const [a, b] = [f(as[0] ?? null), f(as[1] ?? null)];
  if (a === b) return a;
  return typeof a === 'number' ? mix(a, b, as[2]) : [a, b, as[2]];
}

/** The colour of a piece, or else that of what it stands in; also while one of them turns into the other. */
export const inherit = (as, up) => {
  const whole = Array.isArray(up) ? up[1] : up;
  return Array.isArray(as) ? [as[0] ?? whole, as[1] ?? whole, as[2]] : (as ?? up);
};

/** Whether it has a colour, from 0 to 1. */
export const colourShare = (as) => tint(as, (h) => (h ? 1 : 0));
