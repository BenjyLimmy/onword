// The rows of a text, and writing it letter by letter.

import { clamp, linear, rig } from '../../part/index.js';
import { hasCommonWord } from '../shared/text-diff.js';

const WIDEST_PX = { s: 760, m: 900, l: 1200, xl: 1500 };
export const LEADING = 1.25;
/** So many digits of empty room beside a number are not seen; more of them are, and it goes to the middle when it rests. */
export const UNSEEN_DIGITS = 2.2;

export const countWords = (s) => (s ? String(s).split(/\s+/).length : 0);

export const lineStyle = (s) => ({ size: s.px, width: WIDEST_PX[s.size] });

/** Seconds a text of n letters takes to be written: at an easy pace, faster when the next words are near. */
const writingSeconds = (n, start) =>
  clamp(rig.film.limit - start, clamp(n / 60, 0.6, 3), clamp(n / 22, 0.6, 4));

/** The verb type() of the parts whose `typed` runs from 0 to 1. Before the first time nothing of it is there. */
export function writeLetters() {
  const { film } = rig;
  if (!film.onStage(this)) return this;
  const { typed } = this.tracks;
  if (!typed.keys.length) typed.first = 0;
  this.change('typed', 0, { d: 0 });
  this.journey(writingSeconds(this.text.length, Math.max(film.t, this.readyAt)), (t, d) =>
    this.change('typed', 1, { t, d, ease: linear }),
  );
  return this;
}

/** The rows of a text as the pen sets them, each with the place of its first letter: { from, to, indent, x, y }. */
export function placedRows(pen, s, src) {
  const style = lineStyle(s);
  const lines = pen.lines(src, style);
  const top = (s.h - lines.length * s.px * LEADING) / 2;
  let at = 0;
  return lines.map((line, i) => {
    const from = Math.max(src.indexOf(line, at), at);
    at = from + line.length;
    const x = s.align === 'left' ? 0 : (s.w - pen.measure(line, style)) / 2;
    return { from, to: at, indent: 0, x, y: top + (i + 0.5) * s.px * LEADING };
  });
}

/** The rows of a block of text as the pen writes it from y down, each with the place of its first letter. */
export function rowsAt(pen, src, x, y, style, align) {
  let at = 0;
  return pen.lines(src, style).map((line, i) => {
    const from = Math.max(src.indexOf(line, at), at);
    at = from + line.length;
    const left = align === 'left' ? x : x - pen.measure(line, style) / 2;
    return { from, to: at, x: left, y: y + (i + 0.5) * style.size * LEADING };
  });
}

/** Words in a chart stand on its grid: a rim of the ground keeps the lines off them. */
export function isOnLines(node) {
  for (let up = node.home?.parent; up; up = up.home?.parent)
    if (up.def.name === 'axes' || up.def.name === 'plane') return true;
  return false;
}

export const sharesWords = (a, b) =>
  typeof a === 'string' && typeof b === 'string' && a !== '' && b !== '' && hasCommonWord(a, b);
