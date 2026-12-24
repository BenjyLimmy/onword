// The measures of a source text and of a terminal, the bar with their title, and a template string without its indentation.

import { amount } from '../../part/index.js';

/** Letters are so wide at scale 1; a row with more than LETTERS_PER_ROW goes on below. */
export const LETTER_PX = 24;
export const LETTERS_PER_ROW = 64;
export const ROW_PX = 58;
export const SIDE_PX = 40;
export const TOP_PX = 30;
export const MONO_STYLE = { size: 's', font: 'mono', weight: 500 };
const TITLE_BAR_PX = 72;

/** The middle of a row, from the top of the text. */
export const middleOfRow = (r) => (r + 0.5) * ROW_PX;

export const titleBarHeight = (s) => amount(s.label) * TITLE_BAR_PX;

export function drawTitleBar(pen, s, width) {
  const high = titleBarHeight(s);
  if (!high) return;
  pen.group({ alpha: high / TITLE_BAR_PX }, () => {
    pen.text(s.label, SIDE_PX, high / 2 + 2, { size: 's', fill: 'muted' });
    pen.line(3, high, width - 3, high, { stroke: 'line', width: 'thin', cap: 'flat' });
  });
}

/** Without the empty first line and the common indentation a template string brings along. */
export function dedent(src) {
  if (typeof src !== 'string') return src;
  const lines = src
    .replace(/\t/g, '  ')
    .replace(/^\s*\n/, '')
    .trimEnd()
    .split('\n')
    .map((line) => line.trimEnd());
  const deep = Math.min(...lines.filter(Boolean).map((line) => line.match(/^ */)[0].length));
  return lines.map((line) => line.slice(Number.isFinite(deep) ? deep : 0)).join('\n');
}
