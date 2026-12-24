// The columns of a table: their places, their widths, and which one an author means.

import { problem } from '../../part/index.js';
import { quote } from '../../problems.js';
import { asText } from '../shared/row-pieces.js';
import { WORD_STYLE } from './rows.js';

const COLUMN_GAP_PX = 52;
export const PAD_PX = 36;

/** Gives a table its `geometry`: where its columns begin (`xs`), how `wide` they are, and its whole width. Every column is as wide as the widest word it ever holds; numbers stand at its right. */
export function measureColumns(table, pen) {
  const rows = [...table.ever].filter((r) => !r.gap);
  const wide = table.headers.map((header, c) => {
    const words = rows.map((r) => r.kids[c]).filter(Boolean);
    const values = words.filter((w) => !w.head).flatMap(valuesOf);
    const isOfNumbers = values.length > 0 && values.every((v) => typeof v === 'number');
    for (const w of words) w.right = isOfNumbers;
    const isLive = words.some((w) => w.tracks.text.live);
    return Math.ceil(
      Math.max(
        pen.measure(header, WORD_STYLE),
        ...values.map((v) => pen.measure(asText(v), { ...WORD_STYLE, weight: 700 })),
        isLive ? (table.geometry?.wide[c] ?? 0) : 0,
      ),
    );
  });
  const xs = [];
  let end = PAD_PX;
  for (const w of wide) {
    xs.push(end);
    end += w + COLUMN_GAP_PX;
  }
  table.geometry = { xs, wide, w: end - COLUMN_GAP_PX + PAD_PX };
  return table.geometry;
}

/** All that a word ever says. */
const valuesOf = ({ tracks: { text } }) =>
  text.values().map((v) => (typeof v === 'function' ? v() : v));

/** The index of a column given by its number, from 1, or its header. */
export const columnAt = (table, name) =>
  typeof name === 'number' ? name - 1 : table.headers.indexOf(String(name));

export function noColumn(table, name) {
  problem(
    `${table.title} has no column ${quote(name)}`,
    `its columns are ${table.headers.join(', ')}`,
  );
}
