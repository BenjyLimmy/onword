// Draws a way with its arrowhead, and the words on it.

import { clamp, mix, smooth } from '../../part/index.js';
import { GHOST_PX, withGhost } from './strokes.js';
import { CLEAR, lengthOf, pointAt, wayBetween } from './way-geometry.js';
import { WORDS, wordsAt } from './way-words.js';

/** So long the head of an arrow is, in widths of its line. A shorter arrow is a dark dot. */
export const HEAD = 4.6;
/** The cross in the middle of a broken line: from its middle to its ends. */
const CROSS_PX = 14;

const lineWidth = (hue) => (hue ? 7 : 5);

/** Colour and width of a line, also while its colour changes: neutral lines are thin and grey. */
export function stroke(s) {
  const hue = Array.isArray(s.as) ? s.as : s.hue;
  const ink = (h) => (h ? `${h}.line` : 'muted');
  if (!Array.isArray(hue)) return { stroke: ink(hue), width: lineWidth(hue) };
  const [from, to] = hue.slice(0, 2).map((h) => (Array.isArray(h) ? h[1] : h));
  const share = hue[2];
  return {
    stroke: [ink(from), ink(to), share],
    width: mix(lineWidth(from), lineWidth(to), share),
  };
}

/** The same while it is marked: the line is its own mark, darker and heavier. */
function drawnThick(s) {
  const line = stroke(s);
  const marked = s.marked ?? 0;
  if (!(marked > 0)) return line;
  return {
    stroke: line.stroke === 'muted' ? ['muted', 'ink', marked] : line.stroke,
    width: mix(line.width, 10, marked),
  };
}

/** The head goes from the end of a way to its beginning: the one gets smaller, then the other larger. */
function drawTurning(pen, way, style, turn) {
  const all = lengthOf(way);
  const headLength = Math.min(all / 2, style.width * 7.7 * Math.abs(2 * turn - 1));
  const bare = { ...style, head: 'none' };
  if (headLength < 1) {
    pen.arrow(way, bare);
  } else if (turn > 0.5) {
    pen.arrow(wayBetween(way, headLength - 1, all), bare);
    pen.arrow(wayBetween(way, 0, headLength).reverse(), style);
  } else {
    pen.arrow(wayBetween(way, 0, all - headLength + 1), bare);
    pen.arrow(wayBetween(way, all - headLength, all), style);
  }
}

/** A gap opens in the middle of the way, with a cross in it. */
function drawBroken(pen, way, style, { upTo, broken }) {
  const all = lengthOf(way);
  const middle = all / 2;
  const gap = Math.min(30, all / 5) * smooth(clamp(broken * 1.4));
  const drawn = upTo * all;
  pen.arrow(wayBetween(way, 0, middle - gap), {
    ...style,
    head: 'none',
    upTo: clamp(drawn / Math.max(middle - gap, 1)),
  });
  if (drawn > middle + gap) {
    pen.arrow(wayBetween(way, middle + gap, all), {
      ...style,
      upTo: clamp((drawn - middle - gap) / Math.max(all - middle - gap, 1)),
    });
  }
  drawCross(pen, way, style, broken);
}

/** The cross in the gap. */
function drawCross(pen, way, style, broken) {
  const crossed = clamp(broken * 1.6 - 0.6);
  if (!(crossed > 0)) return;
  const [x, y] = pointAt(way, lengthOf(way) / 2);
  for (const slope of [CROSS_PX, -CROSS_PX]) {
    const line = [x - CROSS_PX, y - slope, x + CROSS_PX, y + slope];
    pen.line(...line, { ...style, dash: false, upTo: crossed });
  }
}

/** The cross alone, in the gap of a road. */
export const drawBreak = (pen, s, way) => drawCross(pen, way, drawnThick(s), s.broken);

/**
 * The line itself. `broken` 0..1 opens a gap in its middle with a cross in it. `turn` 0..1: its
 * head moves from its end to its beginning.
 */
export function drawWay(pen, s, way, options) {
  withGhost(pen, s.ghost, (isGhost) => drawAs(pen, s, way, { ...options, isGhost }));
}

function drawAs(pen, s, way, options) {
  const { upTo = 1, broken = 0, turn = 0, bent = way.length > 2, plain = false, isGhost } = options;
  const style = { ...drawnThick(s), dash: s.dashed, cap: bent ? 'flat' : undefined };
  if (isGhost) {
    Object.assign(style, { width: GHOST_PX, dash: true });
    if (style.stroke === 'muted') style.stroke = 'faint';
  }
  if (plain) style.head = 'none';
  let line = way;
  if (turn > 0 && !plain) {
    // a head keeps clear of what it points at, a bare end does not
    line = wayBetween(way, (CLEAR - 3) * turn, lengthOf(way));
    if (turn < 1 && upTo >= 1 && broken <= 0) {
      drawTurning(pen, line, style, turn);
      return;
    }
    if (turn >= 0.5) line = [...line].reverse();
  }
  if (upTo < 1 && upTo * lengthOf(line) < style.width * HEAD) return;
  if (broken <= 0) pen.arrow(line, { ...style, upTo });
  else drawBroken(pen, line, style, { upTo, broken });
}

function wordsInk(s) {
  if (s.hue) return s.ink;
  return s.marked > 0 ? ['muted', 'ink', s.marked] : 'muted';
}

export function drawWords(pen, s, way, spot, carries) {
  const style = { size: 's', weight: 600 };
  const w = pen.measure(s.label, style);
  const r = wordsAt(way, spot, w, carries);
  pen.text(s.label, r.x + w / 2, r.y + WORDS / 2, { ...style, fill: wordsInk(s), align: 'center' });
}
