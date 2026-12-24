// The words of a piece on axes: their box, what they meet, and how they are drawn.
import { amount, clamp, mix, smooth } from '../../part/index.js';
import { WORD_STYLE } from '../shared/strokes.js';

export const HALF_HIGH = 20;
const COME_S = 0.35;

export const halfWidth = (pen, text) => pen.measure(text, WORD_STYLE) / 2;

/** To the right of a point, or to the left. */
function boxAtSide({ px, py, gap }, hw, hh, up, left) {
  const cx = px + (left ? -1 : 1) * (hw + gap + 6);
  const outside = Math.max(cx + hw - up.x1, up.x0 + 6 - cx + hw, 0);
  return {
    cx: clamp(cx, up.x0 + 12 + hw, Math.max(up.x0 + 12 + hw, up.x1 - 6 - hw)),
    cy: clamp(py, up.y1 + hh, up.y0 - 8 - hh),
    hw,
    hh,
    far: outside * 4,
  };
}

/**
 * Where words stand beside a point: clear of the line that passes it
 * at this angle, above it or below it, inside the window. A box is
 * its middle and half its size; `far` is how far it had to move away.
 */
export function wordsBoxBeside(words, hw, hh, up, below) {
  if (words.level) return boxAtSide(words, hw, hh, up, below);
  const { px, py, angle, gap } = words;
  const turn = below ? -1 : 1;
  const side = angle > 0 ? -turn : turn;
  const steep = Math.abs(angle);
  const cx = clamp(
    px + side * smooth(clamp(steep / 0.6)) * (hw + gap),
    up.x0 + 12 + hw,
    Math.max(up.x0 + 12 + hw, up.x1 - 6 - hw),
  );
  const reach = side * (px - cx) * -1;
  const corner = hw - reach; // how far the box goes over to the side where the line comes near
  const far = hh + Math.max(0, gap + Math.sin(steep) * corner) / Math.max(Math.cos(steep), 0.02);
  const cy = clamp(py - turn * far, up.y1 + hh, up.y0 - 8 - hh);
  return { cx, cy, hw, hh, far: far - hh - gap };
}

/** How much of a box a line { f, lo, hi } runs through: 0, or 0.7 and more. */
export function lineThroughBox(line, box) {
  const from = Math.max(line.lo, box.cx - box.hw - 6);
  const to = Math.min(line.hi, box.cx + box.hw + 6);
  if (!(to > from)) return 0;
  const steps = Math.max(2, Math.ceil((to - from) / 12));
  let hits = 0;
  let before;
  for (let i = 0; i <= steps; i++) {
    const y = line.f(mix(from, to, i / steps)) - box.cy;
    const isThere = Number.isFinite(y);
    const crosses = before !== undefined && before * y < 0;
    if (isThere && (Math.abs(y) < box.hh + 6 || crosses)) hits++;
    before = isThere ? y : undefined;
  }
  return hits ? 0.7 + hits / (steps + 1) : 0;
}

export const boxesMeet = (a, b) =>
  Math.abs(a.cx - b.cx) < a.hw + b.hw + 8 && Math.abs(a.cy - b.cy) < a.hh + b.hh + 4;

/**
 * Draws the words of a piece where `arrangeWords` has
 * found them room; the pen stands at (x0, y0) of the axes.
 */
export function drawPieceWords(pen, node, s, up, x0, y0, alpha = 1) {
  const words = node.def.words.call(node, s, up);
  const there = amount(words?.text);
  if (!there || alpha <= 0) return;
  const box = wordsBoxBeside(words, halfWidth(pen, words.text), HALF_HIGH, up, node.below);
  pen.group({ alpha: alpha * there }, () =>
    pen.text(words.text, box.cx - x0, box.cy - y0, {
      ...WORD_STYLE,
      align: 'center',
      halo: 'ground',
      fill: s.ink,
    }),
  );
}

/**
 * Whether the words of a curve or a level stand there yet: they
 * come when their line has come to them, and stay where they are.
 */
export function wordsShown(node, t) {
  if (!node.wordSpells) return 1;
  const spell = node.wordSpells.findLast((x) => x.t <= t);
  if (!spell) return 0;
  return clamp((t - spell.t) / COME_S) * (1 - clamp((t - spell.until) / COME_S));
}
