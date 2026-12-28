// The rows of a table, the words in them, and what an author can hand in as a row.

import { Node, part, problem, rig } from '../../part/index.js';
import { quote } from '../../problems.js';
import { CARRIED, CARRIED_PROPS, glideAt } from '../shared/order.js';
import {
  asText,
  drawBand,
  drawDots,
  drawItemWords,
  wordsShown,
  writeWords,
} from '../shared/row-pieces.js';
import { arrivedText } from '../shared/text-stretch.js';
import { colourShare } from '../shared/tint.js';
import { rowHeight } from './heights.js';

export const WORD_STYLE = { size: 40, weight: 600 };

const broken = (words) => asText(words).split('\n');
export const linesOf = (words) => broken(words).length;
/** The width of the widest line. */
export const wideAs = (pen, words, style) =>
  Math.max(...broken(words).map((line) => pen.measure(line, style)));

const plain = (words) => String(words).replace(/\s+/g, ' ');
/** Whether an author means these words, wherever their lines are broken. */
export const isSame = (words, key) => plain(words) === plain(key);

const word = part('word', {
  args: ['text'],
  main: 'text',
  ring: [16, -3, 1],
  hidden: ['head'],
  props: { text: 'text', head: ['fixed', false] },
  size: (pen, s) => ({
    w: wideAs(pen, s.text, WORD_STYLE),
    h: rowHeight({ lines: linesOf(s.text) }),
  }),
  /** Where its letters begin in its place. */
  left(pen, s) {
    return this.right ? s.w - wideAs(pen, s.text, WORD_STYLE) : 0;
  },
  letters(pen, s) {
    const text = asText(arrivedText(s.text));
    if (linesOf(text) > 1) return null;
    const wide = pen.measure(text, WORD_STYLE);
    const fill = s.as ? s.ink : 'ink';
    return { text, style: WORD_STYLE, fill, x: this.right ? s.w - wide / 2 : wide / 2 };
  },
  draw(pen, s) {
    const x = this.right ? s.w : 0;
    const y = s.h / 2 + 2;
    const style = { ...WORD_STYLE, align: this.right ? 'right' : 'left' };
    if (s.head) {
      writeWords(pen, wordsShown(s.text), x, y, { ...style, fill: s.as ? s.ink : 'muted' });
      return;
    }
    const heavy = Math.max(colourShare(s.as), this.strong ?? 0);
    const fill = s.as ? s.ink : 'ink';
    drawItemWords(pen, wordsShown(s.text), x, y, { ...style, fill }, heavy);
  },
});

const row = part('row', {
  args: ['cells'],
  ring: [-10, -4],
  leaves: 0.3,
  card: true,
  hidden: CARRIED,
  props: { ...CARRIED_PROPS },
  make({ cells }) {
    this.setKids((cells ?? []).map((v) => word(v)));
  },
  /** The others keep their columns. */
  loses(piece, t) {
    rig.film.fade(piece, t);
  },
  arrange(_pen, s) {
    const { xs, wide } = this.table.geometry;
    return s.kids.map((_, c) => ({ x: xs[c], y: 0, w: wide[c], h: s.h }));
  },
  draw(pen, s) {
    pen.group({ y: glideAt(s) * s.h }, () => {
      if (!this.head) drawBand(pen, s, this.frame);
      if (this.gap) drawDots(pen, s.w / 2, s.h / 2, 1);
    });
  },
});

/** '...' stands for rows left out. */
export const isGap = (v) => v === '...' || (Array.isArray(v) && v.length === 1 && v[0] === '...');

function makeRow(table, cells) {
  const gap = isGap(cells);
  const r = row(gap ? [] : cells);
  r.gap = gap;
  r.head = false;
  r.table = table;
  return r;
}

export function headerRow(table) {
  const r = makeRow(table, table.headers);
  r.head = true;
  for (const w of r.kids) {
    w.tracks.head.first = true;
    w.head = true;
    w.ring = [12, -8];
  }
  return r;
}

export function toRows(table, x) {
  if (x instanceof Node && x.def === row.def) {
    x.table = table;
    return [x];
  }
  if (isGap(x)) return [makeRow(table, x)];
  const { headers, title } = table;
  if (!Array.isArray(x)) {
    problem(
      `${quote(x)} is not a row of ${title}`,
      `a row is a list: [${headers.map(quote).join(', ')}], or '...' for rows left out`,
    );
    return [];
  }
  if (x.length !== headers.length) {
    problem(
      `the row ${quote(x)} has ${x.length} words for ${headers.length} columns`,
      `the columns are ${headers.join(', ')}`,
    );
    return [];
  }
  return [makeRow(table, x)];
}
