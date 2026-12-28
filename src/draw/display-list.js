/**
 * The display list: what a pen has recorded, as plain arrays. Lengths are px of the group, turns
 * are clockwise, `line` is the colour of the stroke (0: none), `upTo` how far it is drawn.
 *
 *   ['r', x, y, w, h, radius, fill, line, width, dash, upTo]      rectangle
 *   ['c', x, y, radius, fill, line, width, dash, upTo, fade]      circle; fade: 1 for light, else left out
 *   ['p', path, fill, line, width, dash, upTo, round]             path, see path.js
 *   ['t', text, x, y, size, weight, font, colour, upTo, even]     text; 'h': its halo
 *   ['i', name, x, y, size, line, fill, upTo]                     icon
 *   ['g', x, y, scale, turn, cx, cy, alpha, quiet, scope, box, list]   group
 *   ['k', x, y, w, h, radius, list]                               clip
 */

import { see } from './arguments.js';
import { runWidth } from './measure.js';
import { pathPoints } from './path.js';

export const emptyBox = () => [Infinity, Infinity, -Infinity, -Infinity];

const wordHashes = new Map();

/** Two numbers of 32 bits that stand for a string. */
function wordHash(s) {
  const known = wordHashes.get(s);
  if (known) return known;
  let p = 0x9e3779b9 | 0;
  let q = 0x85ebca6b | 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    p = Math.imul(p ^ c, 0x01000193);
    q = Math.imul(q ^ c, 0x5bd1e995);
    q ^= q >>> 13;
  }
  wordHashes.set(s, [p, q]);
  return [p, q];
}

/** 64 bits over a display list, as 16 hex digits. */
export function hash(list) {
  let a = 0xdeadbeef | 0;
  let b = 0x41c6ce57 | 0;
  const eat = (v) => {
    a = Math.imul(a ^ v, 2654435761);
    a = (a << 13) | (a >>> 19);
    b = Math.imul(b ^ v, 1597334677);
    b = (b << 17) | (b >>> 15);
  };

  const eatNumber = (v) => {
    const w = Math.round(v * 1e5);
    eat(w | 0);
    if (w > 2147483647 || w < -2147483648) eat((w / 4294967296) | 0);
  };

  const walk = (l) => {
    eat(l.length + 7919);
    for (const v of l) {
      if (typeof v === 'number') eatNumber(v);
      else if (typeof v === 'string') wordHash(v).forEach(eat);
      else walk(v);
    }
  };
  walk(list);
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return hex(a) + hex(b);
}

const hex = (v) => (v >>> 0).toString(16).padStart(8, '0');

/** Takes out what a group or a window holds: nothing of it is painted, nothing of it is seen by who asks later. */
export function emptyGroup(op) {
  if (op[0] === 'g') op[11] = [];
  else if (op[0] === 'k') op[6] = [];
}

/** One recorded group, as it is seen when all of the picture is moved and made larger. */
export const inGroup = (op, { x, y, scale }) => ['g', x, y, scale, 0, 0, 0, 1, -1, 0, op[10], [op]];

/** The box round a box that a transform [a, b, c, d, e, f] has turned and moved. */
export function boxAround(m, [x0, y0, x1, y1]) {
  const X = [];
  const Y = [];
  for (const [x, y] of [
    [x0, y0],
    [x1, y0],
    [x0, y1],
    [x1, y1],
  ]) {
    X.push(m[0] * x + m[2] * y + m[4]);
    Y.push(m[1] * x + m[3] * y + m[5]);
  }
  return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
}

/**
 * Every drawn thing with its box in frame px: { kind, text, size, fill, x0, y0, x1, y1, alpha,
 * quiet, by, whole }. size is after scaling; by: the group nearest to it that is not fully there;
 * whole: the box as it is without the window that cuts it, [x0, y0, x1, y1].
 */
export function inspect(list, window) {
  const out = [];
  const whole = { m: [1, 0, 0, 1, 0, 0], alpha: 1, quiet: 0, cut: window, by: undefined };
  readList(list, whole, out);
  return out;
}

/**
 * `within`: how the group that the list belongs to is placed; `cut`: the window [x0, y0, x1, y1]
 * outside which nothing is seen.
 */
function readList(list, within, out) {
  const { m, alpha, quiet, cut, by } = within;
  for (const c of list) {
    if (c[0] === 'g') readList(c[11], groupWithin(c, within), out);
    else if (c[0] === 'k') {
      const [, x, y, w, h, , inner] = c;
      readList(inner, { ...within, cut: cutTo(cut, boxAround(m, [x, y, x + w, y + h])) }, out);
    } else if (DESCRIBE[c[0]]) {
      const { kind, box, ...more } = DESCRIBE[c[0]](c, m);
      const around = boxAround(m, box);
      const [x0, y0, x1, y1] = cutTo(cut, around);
      if (!cut || (x1 >= x0 && y1 >= y0))
        out.push({ kind, x0, y0, x1, y1, alpha, quiet, by, whole: around, ...more });
    }
  }
}

const cutTo = (cut, b) =>
  cut
    ? [
        Math.max(b[0], cut[0]),
        Math.max(b[1], cut[1]),
        Math.min(b[2], cut[2]),
        Math.min(b[3], cut[3]),
      ]
    : b;

function groupWithin(c, { m, alpha, quiet, cut, by }) {
  const [, x, y, s, r, cx, cy, a, q] = c;
  const co = Math.cos(r * Math.PI * 2) * s;
  const si = Math.sin(r * Math.PI * 2) * s;
  const tx = x - co * cx + si * cy;
  const ty = y - si * cx - co * cy;
  return {
    m: [
      m[0] * co + m[2] * si,
      m[1] * co + m[3] * si,
      -m[0] * si + m[2] * co,
      -m[1] * si + m[3] * co,
      m[0] * tx + m[2] * ty + m[4],
      m[1] * tx + m[3] * ty + m[5],
    ],
    alpha: alpha * a,
    quiet: q < 0 ? quiet : q,
    cut,
    by: a < 1 ? c : by,
  };
}

/**
 * What each command that can be seen says of itself, by its letter: its kind, its box in the px of
 * its group, and more.
 */
const DESCRIBE = {
  r: ([, x, y, w, h, , fill, stroke, width]) => ({
    kind: 'rect',
    box: [x, y, x + w, y + h],
    fill,
    stroke,
    width,
  }),
  c: ([, x, y, r, fill, stroke, , , , fade]) => ({
    kind: 'circle',
    box: [x - r, y - r, x + r, y + r],
    fill: fade ? see(fill, 0.5) : fill, // what lies under a light is seen
    stroke,
  }),
  i: ([, text, x, y, size, stroke]) => ({
    kind: 'icon',
    box: [x - size / 2, y - size / 2, x + size / 2, y + size / 2],
    text,
    stroke,
  }),
  t([, text, x, y, size, weight, font, fill, upTo, even], m) {
    const w = runWidth(text, size, font, weight, even === 1);
    return {
      kind: 'text',
      box: [x, y - size * 0.75, x + w, y + size * 0.22],
      text,
      size: size * Math.hypot(m[0], m[1]),
      fill,
      upTo,
      look: [size, font, weight, even === 1],
    };
  },
  p([, path, fill, stroke, width]) {
    const box = emptyBox();
    const points = pathPoints(path);
    for (const [x, y] of points) {
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
    }
    const middle = points[points.length >> 1];
    return { kind: 'path', box, fill, stroke, width, middle };
  },
};

const GROUP_ALPHA = 7; // where a group holds its alpha

/**
 * Words that fade out while other words fade in, in the same place: the old ones go first, then the
 * new ones come, so that they are never read through each other.
 * Which they are is seen from the drawing: they lie on each other, and what one has lost the other
 * has.
 */
export function oneAfterTheOther(list) {
  if (countFading(list) < 2) return;
  const words = inspect(list).filter(
    (i) => i.kind === 'text' && i.by && i.alpha > 0.01 && i.alpha < 0.99,
  );
  const turned = new Map();
  for (const a of words)
    for (const b of words)
      if (a.by !== b.by && a.text !== b.text && isSwap(a, b))
        turned.set(a.by, Math.max(0, 2 * a.alpha - 1) / a.alpha);
  for (const [group, share] of turned) group[GROUP_ALPHA] *= share;
}

/** How many groups in a list are not fully there, not counting those within one. */
function countFading(list) {
  let n = 0;
  for (const c of list) {
    if (c[0] === 'g') n += c[GROUP_ALPHA] < 1 ? 1 : countFading(c[11]);
    else if (c[0] === 'k') n += countFading(c[6]);
  }
  return n;
}

function isSwap(a, b) {
  if (Math.abs(a.alpha + b.alpha - 1) > 0.06) return false;
  const across = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const down = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return across > 4 && down > 0.4 * Math.min(a.y1 - a.y0, b.y1 - b.y0);
}
