// The framed part round a piece.
import { holderAt } from '../../part/index.js';

/** The bordered part a piece lies in: a line to a row of a list starts at the border of the list. */
export function outerFramedPart(node) {
  let out = node;
  for (let up = holderAt(node); up && !up.def.layout && !up.def.overlay; up = holderAt(up))
    if (up.def.framed) out = up;
  return out;
}
