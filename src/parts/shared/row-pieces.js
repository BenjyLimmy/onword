// How the words and the state of an item, or of a row of a table, are written and drawn.

import { piece } from '../../draw/index.js';
import { Swap } from '../../part/index.js';
import { colourShare, tint } from './tint.js';

export function asText(v) {
  if (v == null) return '';
  return typeof v === 'number' && Math.abs(v) >= 10000 ? v.toLocaleString('en-US') : String(v);
}

export const wordsShown = (v) =>
  v instanceof Swap ? new Swap(wordsShown(v.from), wordsShown(v.to), v.p) : asText(v);

/** Three dots: more of the same, left out. across 0: under each other, 1: beside each other. */
export function drawDots(pen, x, y, across, alpha = 1) {
  pen.group({ alpha }, () => {
    for (const k of [-1, 0, 1])
      pen.circle(x + k * 20 * across, y + k * 20 * (1 - across), 5, { fill: 'faint' });
  });
}

/**
 * The band behind a coloured piece, and the card it is while it is carried past others. `frame`:
 * the box it stands in. `solid`: in the full colour, as a box or a cell, and not pale.
 */
export function drawBand(pen, s, frame, solid = false) {
  const fill = tint(s.as, (hue) => {
    if (!hue) return 'surface';
    return solid ? hue : `${hue}.soft`;
  });
  if (colourShare(s.as) && s.lift < 1 && frame?.t === s.t) {
    const drawFill = () => pen.rect(0, 0, s.w, s.h, { fill });
    pen.group({ alpha: 1 - s.lift }, () =>
      pen.clip(frame.x, frame.y, frame.w, frame.h, drawFill, { radius: 15 }),
    );
  }
  if (!s.lift) return;
  const rim = tint(s.as, (hue) => (hue ? `${hue}.line` : 'rim'));
  const edge = tint(s.as, (hue) => (hue ? `${hue}.edge` : 'edge'));
  pen.group({ alpha: s.lift }, () =>
    piece(pen, 7, 3, s.w - 14, s.h - 6, { radius: 10, deep: 6, tone: { fill, rim, edge } }),
  );
}

const hasLines = (words) =>
  words instanceof Swap ? hasLines(words.from) || hasLines(words.to) : words.includes('\n');

/** Words with their middle at y, in as many lines as the author broke them into. */
export function writeWords(pen, words, x, y, style) {
  if (hasLines(words)) pen.block(words, x, y, { ...style, middle: true });
  else pen.text(words, x, y, style);
}

/** Words of a piece; in a coloured one they are a little heavier. */
export function drawItemWords(pen, words, x, y, style, heavy) {
  const drawAs = (weight, alpha) =>
    pen.group({ alpha }, () => writeWords(pen, words, x, y, { ...style, weight }));
  if (heavy < 1) drawAs(600, 1 - heavy);
  if (heavy > 0) drawAs(700, heavy);
}
