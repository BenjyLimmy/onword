// Where a stretch of a source is, followed through its changes.

import { isLive, rig } from '../../part/index.js';
import {
  LETTER_PX,
  LETTERS_PER_ROW,
  middleOfRow,
  ROW_PX,
  SIDE_PX,
  TOP_PX,
} from '../shared/mono.js';
import { inkOfPiece, looksDifferent, softOf, tintedRanges } from '../shared/text-colours.js';
import { letterOrigins } from '../shared/text-diff.js';
import { cellOf, textRows, widestRow } from '../shared/text-rows.js';

/** How much larger than its smallest letters a source is written. */
const SCALES = { s: 0.9, m: 1, l: 1.3, xl: 1.7 };
export const scaleOf = (s) => SCALES[s.size] ?? 1;

export const rowsOf = (src) => textRows(src, LETTERS_PER_ROW);

export function letterPoint(src, i) {
  const [row, column] = cellOf(rowsOf(src), i);
  return [SIDE_PX + column * LETTER_PX, TOP_PX + middleOfRow(row)];
}

export const rowOf = (src, i) => cellOf(rowsOf(src), i)[0];

/** Where a piece is in a source, followed through every change since it was pointed at: [from, to] or null. */
export function rangeNow(host, piece, src) {
  const n = host.tracks.src.keys.length;
  if (piece.known?.n !== n) piece.known = { n, at: rangesBySource(host, piece) };
  const { at } = piece.known;
  if (!at.has(src)) at.set(src, firstOccurrence(src, piece.text));
  return at.get(src);
}

function firstOccurrence(src, text) {
  const i = src.indexOf(text);
  return i < 0 ? null : [i, i + text.length];
}

/** Every wording this source has in the film, and the range of the piece in it. */
function rangesBySource(host, piece) {
  const { src } = host.tracks;
  const sources = src.values().map((v) => (isLive(v) ? '' : (v ?? '')));
  const { at: made, version } = piece.made;
  const ranges = new Map([[sources[version], made]]);
  let range = made;
  for (let i = version + 1; i < sources.length; i++) {
    const origins = letterOrigins(sources[i - 1], sources[i]);
    const goesTo = targetsOf(sources[i - 1], origins);
    range = followRange(sources[i - 1], sources[i], range, goesTo, piece.text);
    if (!ranges.has(sources[i])) ranges.set(sources[i], range);
  }
  range = made;
  for (let i = version - 1; i >= 0; i--) {
    const origins = letterOrigins(sources[i], sources[i + 1]);
    range = followRange(sources[i + 1], sources[i], range, origins, piece.text);
    if (!ranges.has(sources[i])) ranges.set(sources[i], range);
  }
  return ranges;
}

/** For each letter of the old text the place it goes to, or -1. */
function targetsOf(old, origins) {
  const goesTo = new Int32Array(old.length).fill(-1);
  origins.forEach((from, i) => {
    if (from >= 0) goesTo[from] = i;
  });
  return goesTo;
}

/** The range of `src` in `next`; `goesTo` says for each letter of `src` where it is there. */
function followRange(src, next, range, goesTo, text) {
  const ends = range && endsAfter(src, next, range, goesTo);
  if (ends) {
    let [from, to] = ends;
    while (from < to && !next[from].trim()) from++;
    while (to > from && !next[to - 1].trim()) to--;
    if (to > from) return [from, to];
  }
  return text ? firstOccurrence(next, text) : null;
}

/** A word that was replaced inside the range, or at its ends, belongs to it still. */
function endsAfter(src, next, [start, end], goesTo) {
  /** Where the nearest letter of this line goes that is still there, from `k` on in this direction; or -1. */
  const nearestKept = (k, step) => {
    let i = k;
    while (i >= 0 && i < src.length && goesTo[i] < 0 && src[i] !== '\n') i += step;
    return i < 0 || i >= src.length || src[i] === '\n' ? -1 : goesTo[i];
  };
  const first = goesTo[start];
  const last = goesTo[end - 1];
  const inside = [...goesTo.subarray(start, end)].filter((i) => i >= 0);
  let from = first >= 0 ? first : nearestKept(start - 1, -1) + 1;
  let to = last >= 0 ? last + 1 : nearestKept(end, 1);
  if (first < 0 && !from) from = inside.length ? inside[0] : -1;
  if (last < 0 && to < 0 && from >= 0) {
    const kept = new Set(goesTo);
    to = inside.length ? inside.at(-1) + 1 : from;
    while (to < next.length && next[to] !== '\n' && !kept.has(to)) to++;
  }
  return from >= 0 && to > from ? [from, to] : null;
}

/** The rectangle of a stretch of a source; `wide` for whole lines. */
export function rangeBox(src, [from, to], wide, width) {
  const rows = rowsOf(src);
  const [r0, c0] = cellOf(rows, from);
  const [r1, c1] = cellOf(rows, Math.max(to - 1, from));
  const y = TOP_PX + r0 * ROW_PX;
  const high = (r1 - r0 + 1) * ROW_PX;
  if (wide) return { x: SIDE_PX - 14, y: y + 7, w: width - 2 * SIDE_PX + 28, h: high - 14 };
  if (r0 === r1) {
    const left = roomBeside(src[from - 1]);
    const right = roomBeside(src[to]);
    return {
      x: SIDE_PX + c0 * LETTER_PX - left,
      y: y + 5,
      w: (c1 - c0 + 1) * LETTER_PX + left + right,
      h: high - 10,
    };
  }
  const touched = rows.slice(r0, r1 + 1);
  const left = Math.min(
    ...touched.map((row) => row.indent + src.slice(row.from, row.to).search(/\S|$/)),
  );
  return {
    x: SIDE_PX + left * LETTER_PX - 4,
    y: y + 5,
    w: (widestRow(touched) - left) * LETTER_PX + 8,
    h: high - 10,
  };
}

/** The ring keeps off a neighbour that touches it. */
const roomBeside = (letter) => (letter === undefined || !letter.trim() ? 4 : -1);

/** The coloured stretches of a source: the film's words, then what the author coloured. */
export function colouredRanges(host, src) {
  const words = tintedRanges(rig.film.tints, src).map(({ from, to, hue }) => ({
    from,
    to,
    ink: `${hue}.ink`,
    soft: `${hue}.soft`,
  }));
  const whole = host.read();
  const pieces = [...host.ever]
    .filter((x) => x.made)
    .flatMap((x) => {
      const s = x.read();
      const range = looksDifferent(s, whole) && rangeNow(host, x, src);
      if (!range) return [];
      return [{ from: range[0], to: range[1], ink: inkOfPiece(s, whole), soft: softOf(s.as) }];
    });
  return [...words, ...pieces];
}
