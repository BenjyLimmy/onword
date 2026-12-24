// Draws a source: its rows, its coloured grounds, its empty places.

import { clamp, mix, panel, Swap } from '../../part/index.js';
import {
  drawTitleBar,
  LETTER_PX,
  MONO_STYLE,
  middleOfRow,
  SIDE_PX,
  TOP_PX,
  titleBarHeight,
} from '../shared/mono.js';
import { colourRuns, fillAt } from '../shared/text-colours.js';
import { letterOrigins } from '../shared/text-diff.js';
import { morph } from '../shared/text-morph.js';
import { arrivedText } from '../shared/text-stretch.js';
import { colouredRanges, letterPoint, rangeNow, rowOf, rowsOf, scaleOf } from './source-places.js';

/** A letter that stands for an empty place: a narrow empty box, and one box for several of them. */
export const EMPTY_PLACE = '\u25a1';
export const PAGE_DEPTH_PX = 8;
const GROUND_HIGH_PX = 50;

/** A pen that draws the boxes of the empty places where it writes the letters round them, in the colour that those letters would have. */
function penWithEmptyPlaces(pen) {
  return Object.assign(Object.create(pen), {
    text(words, x, y, style = {}) {
      const runs = Array.isArray(words) ? words : [[words, style.fill ?? 'ink']];
      if (!runs.some(([text]) => String(text).includes(EMPTY_PLACE)))
        return pen.text(words, x, y, style);
      const letters = runs.flatMap(([text, fill]) => [...String(text)].map((c) => [c, fill]));
      letters.forEach(([letter, fill], i) => {
        if (letter !== EMPTY_PLACE || letters[i - 1]?.[0] === EMPTY_PLACE) return;
        let end = i + 1;
        while (letters[end]?.[0] === EMPTY_PLACE) end++;
        pen.rect(x + i * LETTER_PX + 1, y - 22, (end - i) * LETTER_PX - 2, 44, {
          fill: 'surface',
          stroke: edgeOf(fill),
          width: 'normal',
          radius: 6,
        });
      });
      const bare = (text) => String(text).replaceAll(EMPTY_PLACE, ' ');
      const written = Array.isArray(words)
        ? words.map(([text, ...more]) => [bare(text), ...more])
        : bare(words);
      return pen.text(written, x, y, style);
    },
  });
}

function edgeOf(fill) {
  if (Array.isArray(fill)) return [edgeOf(fill[0]), edgeOf(fill[1]), fill[2]];
  return /\.ink$/.test(fill) ? fill.replace(/ink$/, 'line') : 'faint';
}

/** The pale ground of a coloured stretch, row by row. */
function groundBoxes(src, range) {
  return rowsOf(src).flatMap((row, r) => {
    const from = Math.max(row.from, range.from);
    const text = src.slice(from, Math.min(row.to, range.to));
    const lead = text.search(/\S/);
    if (range.to <= from || lead < 0) return [];
    const x = SIDE_PX + (row.indent + from - row.from + lead) * LETTER_PX;
    const y = TOP_PX + middleOfRow(r);
    return [[x - 7, y - 25, text.trim().length * LETTER_PX + 14, GROUND_HIGH_PX]];
  });
}

const paintBoxes = (pen, boxes, fill) => {
  for (const box of boxes) pen.rect(...box, { fill, radius: 8 });
};

/** The grounds under a source that changes: one whose text stays moves with it, the others go and come. */
function drawChangingGrounds(pen, old, fresh, { out, move, come }) {
  const origins = letterOrigins(old.src, fresh.src);
  const moved = new Set();
  for (const range of fresh.ranges) {
    const before = old.ranges.find(
      (r) =>
        origins[range.from] === r.from && range.to - range.from === r.to - r.from && !moved.has(r),
    );
    const to = groundBoxes(fresh.src, range);
    const from = before && groundBoxes(old.src, before);
    if (from?.length === to.length) {
      moved.add(before);
      const boxes = to.map((box, i) => box.map((v, k) => mix(from[i][k], v, move)));
      paintBoxes(pen, boxes, [before.soft, range.soft, move]);
    } else if (come > 0) pen.group({ alpha: come }, () => paintBoxes(pen, to, range.soft));
  }
  if (out > 0)
    pen.group({ alpha: out }, () => {
      for (const range of old.ranges)
        if (!moved.has(range)) paintBoxes(pen, groundBoxes(old.src, range), range.soft);
    });
}

/** Behind which letter a source ends that is typed so far, 0 to 1. */
function typedLength(src, typed) {
  if (typed >= 1) return src.length;
  let left = Math.floor(typed * src.replace(/\s/g, '').length + 1e-6);
  let end = 0;
  for (let i = 0; i < src.length && left > 0; i++)
    if (src[i].trim()) {
      left--;
      end = i + 1;
    }
  return end;
}

/** A source at rest, or as far as it is typed; returns the place of the caret. */
function drawAtRest(pen, src, ranges, { typed = 1, plain }) {
  const cut = typedLength(src, typed);
  for (const r of ranges)
    if (r.from < cut) paintBoxes(pen, groundBoxes(src, { ...r, to: Math.min(r.to, cut) }), r.soft);
  let caret = [SIDE_PX, TOP_PX + middleOfRow(0)];
  rowsOf(src).forEach((row, r) => {
    const text = src.slice(row.from, Math.min(row.to, cut));
    const lead = text.search(/\S/);
    if (lead < 0) return;
    const y = TOP_PX + middleOfRow(r);
    const colour = (k) => fillAt(ranges, row.from + lead + k, plain);
    const x = SIDE_PX + (row.indent + lead) * LETTER_PX;
    pen.text(colourRuns(text.slice(lead), colour), x, y, MONO_STYLE);
    caret = [SIDE_PX + (row.indent + text.length) * LETTER_PX, y];
  });
  return caret;
}

export function drawCode(pen, s) {
  const scale = scaleOf(s);
  pen.group({ scale }, () => drawPage(this, penWithEmptyPlaces(pen), s, s.w / scale, s.h / scale));
}

function drawPage(node, pen, s, w, h) {
  const plain = s.off > 0.5 || s.ghost > 0.5 ? 'muted' : 'ink';
  panel(pen, s, 0, 0, w, h, { deep: PAGE_DEPTH_PX });
  drawTitleBar(pen, s, w);
  pen.group({ y: titleBarHeight(s) }, () => {
    if (s.src instanceof Swap && s.typed >= 1) drawChange(node, pen, s.src, plain);
    else drawTyped(node, pen, s, plain);
  });
}

function drawTyped(node, pen, { src, typed }, plain) {
  if (src instanceof Swap)
    pen.group({ alpha: 1 - clamp(src.p * 3) }, () =>
      drawAtRest(pen, src.from, colouredRanges(node, src.from), { plain }),
    );
  const now = arrivedText(src) ?? '';
  const [x, y] = drawAtRest(pen, now, colouredRanges(node, now), { typed, plain });
  const caret = clamp(Math.min(typed, 1 - typed) * 30);
  if (caret) pen.group({ alpha: caret }, () => pen.rect(x + 3, y - 23, 5, 46, { fill: 'ink' }));
}

function drawChange(node, pen, { from, to, p }, plain) {
  const old = { src: from, ranges: colouredRanges(node, from) };
  const fresh = { src: to, ranges: colouredRanges(node, to) };
  const options = {
    place: letterPoint,
    rowOf,
    style: { ...MONO_STYLE, fill: plain },
    key: 'code',
  };
  drawChangingGrounds(pen, old, fresh, morph(null, from, to, p, options));
  morph(pen, from, to, p, {
    ...options,
    ranges: (src) => (src === from ? old.ranges : fresh.ranges),
  });
}

/** Writes one stretch at full strength over the quiet rest. */
export function drawLit(pen, piece, s) {
  const src = arrivedText(s.src) ?? '';
  const range = rangeNow(this, piece, src);
  if (!range) return;
  const [start, end] = range;
  const at = this.def.placeOfStretch.call(this, piece, s);
  const ranges = colouredRanges(this, src);
  const scale = scaleOf(s);
  pen.group({ x: -at.x, y: titleBarHeight(s) * scale - at.y, scale }, () =>
    rowsOf(src).forEach((row, r) => {
      const from = Math.max(row.from, start);
      const text = src.slice(from, Math.min(row.to, end));
      const lead = text.search(/\S/);
      if (lead < 0) return;
      const x = SIDE_PX + (row.indent + from - row.from + lead) * LETTER_PX;
      const y = TOP_PX + middleOfRow(r);
      const wide = text.trim().length * LETTER_PX + 12;
      pen.rect(x - 6, y - 25, wide, GROUND_HIGH_PX, { fill: 'surface', radius: 8 });
      for (const g of ranges)
        if (g.from < end && g.to > start) paintBoxes(pen, groundBoxes(src, g), g.soft);
      const colour = (k) => fillAt(ranges, from + lead + k, 'ink');
      pen.text(colourRuns(text.slice(lead), colour), x, y, MONO_STYLE);
    }),
  );
}
