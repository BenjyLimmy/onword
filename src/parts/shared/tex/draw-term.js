// Draws one term of a formula: signs, a bar, an outline or a line.
import { glyphOutline } from './glyph-outline.js';

const LINE_EM = 0.055;

/** How thick a line of a formula is, in px. */
export const lineWidth = (em) => em * LINE_EM;

/** `room`: { x, y, w, h } in px; `base`: the line on which its signs stand; `em` in px. */
export function drawTerm(pen, term, { x, y, w, h }, { base, em, fill, halo }) {
  if (term.kind === 'glyph') {
    for (const { sign, font, dx } of term.parts) {
      pen.text(sign, x + dx * em, base, { size: em, font, base: 'line', fill, halo });
    }
  } else if (term.kind === 'bar') {
    pen.rect(x, y, w, h, { fill, radius: h / 2 });
  } else if (term.kind === 'path') {
    const draw = () => pen.path(glyphOutline(term, w, em), { fill });
    if (x || y) pen.group({ x, y }, draw);
    else draw();
  } else {
    const at = ([dx, dy]) => [x + (dx / term.w) * w, y + (dy / term.h) * h];
    pen.line(...at(term.from), ...at(term.to), { stroke: fill, width: lineWidth(em) });
  }
}
