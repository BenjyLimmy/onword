// A long text in rows of at most so many letters, where a letter lies in them, and where words occur.

import { remember } from './remember.js';

export const escaped = (word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Where a text occurs, as a word of its own if it does so anywhere: [[from, to], ...]. Line breaks and spaces are alike. */
export function occurrences(src, key) {
  const words = String(key).trim().split(/\s+/).map(escaped).join('\\s+');
  if (!words) return [];
  const all = (pattern) =>
    [...src.matchAll(new RegExp(pattern, 'gu'))].map((m) => [m.index, m.index + m[0].length]);
  const edge = '[\\p{L}\\p{N}_]';
  const own = all(`(?<!${edge}(?=${edge}))${words}(?!(?<=${edge})${edge})`);
  return own.length ? own : all(words);
}

const rowsCache = new Map();

/** A source in rows of at most `most` letters: { from, to, line, indent }; what is too long goes on below, set in a little further. */
export function textRows(src, most = 64) {
  return remember(rowsCache, `${most}|${src}`, () => {
    const rows = [];
    let at = 0;
    src.split('\n').forEach((text, line) => {
      for (const { from, to, indent } of piecesOfLine(text, most))
        rows.push({ from: at + from, to: at + to, line, indent });
      at += text.length + 1;
    });
    return rows;
  });
}

function piecesOfLine(text, most) {
  const pieces = [];
  const deep = text.match(/^\s*/)[0].length;
  let from = 0;
  let indent = 0;
  while (text.length - from + indent > most) {
    const cut = cutOf(text, from, most - indent, deep);
    pieces.push({ from, to: from + cut, indent });
    from += cut;
    indent = Math.min(deep + 4, most / 2);
    while (text[from] === ' ') from++;
  }
  pieces.push({ from, to: text.length, indent });
  return pieces;
}

/** How many letters go into this row: up to a space, else up to a sign, else as many as there is room for. */
function cutOf(text, from, room, deep) {
  const piece = text.slice(from, from + room + 1);
  let cut = piece.lastIndexOf(' ');
  if (cut <= Math.max(deep, room * 0.4)) {
    const signs = [',', '(', '.', '/', '=', '|', '&'];
    cut = Math.max(...signs.map((sign) => piece.slice(0, room).lastIndexOf(sign)));
  }
  return cut > Math.max(from ? 0 : deep, room * 0.4) ? cut + 1 : room;
}

export const widestRow = (rows) => Math.max(0, ...rows.map((r) => r.indent + r.to - r.from));

/** Row and column of a letter. */
export function cellOf(rows, at) {
  let i = rows.length - 1;
  while (i > 0 && rows[i].from > at) i--;
  return [i, rows[i].indent + at - rows[i].from];
}
