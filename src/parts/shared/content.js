// What a place holds, and what is sent: a word on a small card.

import { badge, clamp, rig, Swap } from '../../part/index.js';

const TEXT_PX = 45;
/** The card, with the room at the sides of its word. */
export const CONTENT_PX = { w: 126, h: 58, side: 22 };

/** Words such as PENDING are written as they stand in the code. */
const styleOf = (text) =>
  /^[A-Z][A-Z_]+$/.test(text) ? { size: TEXT_PX, font: 'mono' } : { size: TEXT_PX, weight: 700 };

/** `least`: how wide the author wants it, 0 for as wide as cards are; words that need more get it. */
export function contentWidth(pen, text, least = 0) {
  const usual = least || CONTENT_PX.w;
  if (!text || text === BLANK) return usual;
  return Math.max(usual, pen.measure(text, styleOf(text)) + 2 * CONTENT_PX.side);
}
/** On a card that says nothing, and is only one of many. */
export const BLANK = ' ';

/** A word that the film gave a colour, by its name or as one of its words, has it here too. */
export const hueOf = (text) => rig.film?.colours[text] ?? rig.film?.tints.get(text) ?? null;

/** Its middle is at x, y. `ghost` 0 to 1: only an outline, for it is not sure yet. `beside`: so much wider it is at the right of its word. */
export function drawContent(
  pen,
  { x, y, text, hue, ghost = 0, growth = 1, high = CONTENT_PX.h, beside = 0, least = 0 },
) {
  const h = high / growth;
  const w = contentWidth(pen, text, least) + beside;
  const box = [-w / 2, -h / 2, w, h];
  const style = { ...styleOf(text), align: 'center' };
  pen.group({ x, y, scale: growth }, () => {
    if (ghost > 0) {
      const look = { fill: hue ? `${hue}.soft` : 'surface', stroke: hue ? `${hue}.edge` : 'faint' };
      pen.rect(...box, { ...look, width: 4, dash: true, radius: 14 });
      pen.text(text, -beside / 2, 0, { ...style, fill: hue ? `${hue}.ink` : 'ink' });
    }
    if (ghost >= 1) return;
    pen.group({ alpha: 1 - ghost }, () => {
      const edge = hue ? `${hue}.edge` : 'edge';
      pen.rect(-w / 2, -h / 2 + 5, w, h, { fill: edge, radius: 14 });
      pen.rect(...box, { fill: hue ?? 'surface', stroke: edge, width: 'thin', radius: 14 });
      pen.text(text, -beside / 2, 0, { ...style, fill: hue ? `${hue}.on` : 'ink' });
    });
  });
}

/** What is there of a content that changes: the old goes, then the new comes. [text, share][] */
export function contentsNow(content) {
  if (!(content instanceof Swap)) return content ? [[content, 1]] : [];
  const { from, to, p } = content;
  return [
    ...contentsNow(from).map(([text, share]) => [text, share * clamp(1 - 2 * p)]),
    ...contentsNow(to).map(([text, share]) => [text, share * clamp(2 * p - 1)]),
  ].filter(([, share]) => share > 0);
}

/** The sign of what is dead; `dead` 0 to 1. */
export const drawCross = (pen, x, y, size, dead) =>
  drawSign(pen, 'no', { x, y, share: dead, size, colour: 'red', on: 'red.on' });

/** The sign of what holds good, as every part has it; `sure` 0 to 1. */
export const drawTick = (pen, x, y, size, sure) => drawSign(pen, 'ok', { x, y, share: sure, size });

function drawSign(pen, kind, { x, y, share, ...look }) {
  const scale = clamp(2 * share - 1); // what it stands over is gone by then
  if (scale > 0) pen.group({ x, y, scale }, () => badge(pen, 0, 0, kind, look));
}
