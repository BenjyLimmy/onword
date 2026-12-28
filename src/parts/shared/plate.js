// How a program or a store looks: a plate with a sign and a name, and the lines that it runs. For the parts system and board.

import { clamp } from '../../part/index.js';
import { contentsNow, drawCross } from './content.js';
import { tint } from './tint.js';

/** Words, and what is round them, are so large at growth 1. */
export const TEXT_PX = 45;
export const NAME_STYLE = { size: 48, weight: 700 };
export const PLACE_STYLE = { size: TEXT_PX, weight: 600 };
export const CODE_STYLE = { size: TEXT_PX, font: 'mono' };

/** The strip of a name. */
export const HEAD_PX = 78;
/** The lower edge, which makes it a thing. */
export const EDGE_PX = 7;
/** A line, or a place, with the room round it. */
export const LEVEL_PX = { usual: 73, least: 56 };
/** Between the sides of a plate and what is in it. */
export const INSET_PX = 14;
export const SIDE_PX = 20;
/** The sign of a plate, and the room between it and a name beside it. */
export const ICON_PX = 54;
export const BESIDE_PX = 14;
/** The room of the cross at the right of a name. */
export const CROSS_PX = 74;
/** So low the middle of a name under its sign is. */
const UNDER_PX = 98;

const CORNER_PX = 24;
/** How strong a line is that has not run yet, and one that never will. */
const TO_COME = 0.6;
const NEVER = 0.35;
/** How much a dark face loses when it is quiet. */
const FADED = 0.7;

/** Its face, which has the colour `own`, and its edge. `dead`, `off`, `ghost`, 0 to 1: it is ended, closed, or not there yet. */
export function drawFace(pen, { w, h }, { as, own = 'surface', dead = 0, off = 0, ghost = 0 }) {
  const edge = as ? tint(as, (hue) => (hue ? `${hue}.edge` : 'edge')) : ['edge', 'red', dead];
  const face = h - EDGE_PX;
  const solid = () => {
    pen.rect(0, EDGE_PX, w, face, { fill: edge, radius: CORNER_PX });
    const fill = off > 0 ? [own, 'sunk', off] : [own, 'red.soft', dead];
    pen.rect(0, 0, w, face, { fill, stroke: edge, width: 4, radius: CORNER_PX });
  };
  if (!ghost) {
    solid();
    return;
  }
  pen.group({ alpha: 1 - ghost }, solid);
  const outline = { stroke: 'faint', width: 4, dash: true, radius: CORNER_PX };
  pen.group({ alpha: ghost }, () => pen.rect(0, 0, w, face, outline));
}

/**
 * The signs of all plates stand on one line, with the name beside or under them. Over a name the cross takes the place of the sign.
 * `dies`: the cross comes at some time, and a name beside it leaves it its room.
 */
export function drawName(pen, { w, name, icon, isOver, growth: g, head, dead, dies, fill }) {
  const size = ICON_PX * g;
  const y = head / 2;
  const style = { ...NAME_STYLE, size: NAME_STYLE.size * g, ...(fill && { fill }) };
  const paint = fill && { stroke: fill };
  if (isOver) {
    const alpha = clamp(1 - 2 * dead);
    if (icon) pen.group({ alpha }, () => pen.icon(icon, w / 2, y, size, paint));
    drawCross(pen, w / 2, y, size, dead);
    pen.text(name, w / 2, UNDER_PX * g, { ...style, align: 'center' });
    return;
  }
  const x = SIDE_PX * g;
  if (icon) pen.icon(icon, x + size / 2, y, size, paint);
  const from = icon ? x + size + BESIDE_PX * g : x;
  const room = w - from - (SIDE_PX + (dies ? CROSS_PX : 0)) * g;
  // in a plate that was given its width it is as large as it has room
  style.size *= Math.min(1, room / Math.max(1, nameWidth(pen, name, style)));
  pen.text(name, from, y, { ...style, align: 'left' });
  drawCross(pen, w - 48 * g, y, 58 * g, dead);
}

const nameWidth = (pen, name, style) =>
  Math.max(...contentsNow(name).map(([text]) => pen.measure(text, style)), 1);

/**
 * The dark face of a terminal runs, a pale one does not. The line that runs now is `lit`, 0 to 1, and a red line
 * stands where it stopped, unless `isCut` is false. The middle of line i is at from + (i + 0.5) * step, and the face is `h` high.
 */
export function drawLines(
  pen,
  { w, from, h, step, growth, lines, ran, lit, dead, quiet, font, isCut = true },
) {
  const [x, wide] = [INSET_PX, w - 2 * INSET_PX];
  const middle = (level) => from + (level + 0.5) * step;
  const style = { ...CODE_STYLE, size: CODE_STYLE.size * growth, align: 'left', fill: 'ink' };
  const letters = font ? { ...style, font, weight: 600 } : style;
  const write = (still) => {
    for (const [i, text] of lines.entries())
      pen.group({ alpha: still + (1 - still) * clamp(ran - i) }, () =>
        pen.text(text, x + SIDE_PX * growth, middle(i), letters),
      );
  };
  // half way neither its light words nor its dark ones can be read
  const alpha = Math.abs(1 - 2 * dead);
  if (dead > 0) pen.rect(x, from, wide, h, { fill: 'surface', radius: 14 });
  // its own ground would stay as dark as it is while all round it grows quiet
  pen.group({ alpha: 1 - FADED * quiet, quiet: 0, scope: 'terminal' }, () => {
    pen.group({ alpha: 1 - dead }, () => {
      pen.rect(x, from, wide, h, { fill: 'ground', radius: 14 });
      const high = Math.min(step - 10, LEVEL_PX.usual * growth);
      const y = middle(Math.max(ran, 1) - 1) - high / 2;
      const bright = { fill: ['ground', 'ink', 0.27], radius: 10 };
      pen.group({ alpha: lit }, () => pen.rect(x + 6, y, wide - 12, high, bright));
    });
    if (dead < 0.5) pen.group({ alpha }, () => write(TO_COME));
  });
  if (dead >= 0.5) pen.group({ alpha }, () => write(NEVER));
  const cut = isCut ? clamp(2 * dead - 1) : 0;
  if (!(cut > 0)) return;
  const y = from + Math.round(ran) * step;
  pen.line(2, y, 2 + (w - 4) * cut, y, { stroke: 'red', width: 9, cap: 'flat' });
}
