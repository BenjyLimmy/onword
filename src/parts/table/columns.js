// The columns of a table: their places, their widths, and which one an author means.

import { problem } from '../../part/index.js';
import { quote } from '../../problems.js';
import { isSame, linesOf, WORD_STYLE, wideAs } from './rows.js';

const COLUMN_GAP_PX = 52;
export const PAD_PX = 36;

/** Gives a table its `geometry`: where its columns begin (`xs`), how `wide` they are, and its whole width. Every column is as wide as the widest word it ever holds, and every row has room for the most `lines`; numbers stand at its right. */
export function measureColumns(table, pen) {
  const rows = table.pieces.filter((r) => !r.gap);
  for (const r of rows) r.lines = mostLines(r);
  const wide = table.headers.map((header, c) => {
    const words = rows.map((r) => r.kids[c]).filter(Boolean);
    const values = words.filter((w) => !w.head).flatMap(valuesOf);
    const isOfNumbers = values.length > 0 && values.every((v) => typeof v === 'number');
    for (const w of words) w.right = isOfNumbers;
    const isLive = words.some((w) => w.tracks.text.live);
    return Math.ceil(
      Math.max(
        wideAs(pen, header, WORD_STYLE),
        ...values.map((v) => wideAs(pen, v, { ...WORD_STYLE, weight: 700 })),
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

/** How many lines the fullest cell of a row ever has. */
const mostLines = (r) => {
  const isLive = r.kids.some((w) => w.tracks.text.live);
  return Math.max(isLive ? (r.lines ?? 1) : 1, ...r.kids.flatMap(valuesOf).map(linesOf));
};

/** All that a word ever says. */
const valuesOf = ({ tracks: { text } }) =>
  text.values().map((v) => (typeof v === 'function' ? v() : v));

/** The index of a column given by its number, from 1, or its header. */
export const columnAt = (table, name) =>
  typeof name === 'number' ? name - 1 : table.headers.findIndex((header) => isSame(header, name));

export function noColumn(table, name) {
  problem(
    `${table.title} has no column ${quote(name)}`,
    `its columns are ${table.headers.join(', ')}`,
  );
}
