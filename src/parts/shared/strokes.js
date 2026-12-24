// How lines on axes and planes are drawn: how much of
// them is there, paler, with an outline round them.
import { mix as blend, see } from '../../draw/index.js';
import { smooth } from '../../part/index.js';

export const WORD_STYLE = { size: 's', weight: 700, digits: 'even' };

/** A colour, or one on its way to another, [from, to, share], seen through at `alpha`. */
export const paler = (colour, alpha) =>
  see(Array.isArray(colour) ? blend(...colour) : colour, alpha);

/** [share of its length, alpha]: a line is traced when it comes and fades when it goes. */
export function drawnShare(node, s) {
  const leaves = node.seen.target(s.t) === 0;
  if (leaves) return [1, s.enter / Math.min(1, s.enter * 4 || 1)];
  return [s.enter >= 1 ? 1 : smooth(1 - Math.cbrt(1 - s.enter)), 1];
}

/** Draws a line, `draw(isGhost)`, and the change between the two: as a ghost it is thin and dashed. */
export function withGhost(pen, ghost, draw) {
  if (!(ghost > 0)) {
    draw(false);
    return;
  }
  if (ghost < 1) pen.group({ alpha: 1 - ghost }, () => draw(false));
  pen.group({ alpha: ghost }, () => draw(true));
}
/** px of a line that is a ghost. */
export const GHOST_PX = 4;

/**
 * The outline round a line that is marked: `draw(stroke,
 * width)` draws the line, `share` is how far the mark has come.
 */
export const outlined = (pen, share, draw) => {
  if (!share) return;
  pen.group({ alpha: share }, () => {
    draw('ink', 20);
    draw('ground', 13);
  });
};
