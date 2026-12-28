// How long a path is, and its first part up to a length.
import { OP_LENGTH, pathPoints } from './path.js';

/** Béziers are measured by 12 chords. */
const CHORDS = 12;

const bezier = (a, b, c, d, t) => {
  const s = 1 - t;
  return s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
};

function chordLengths(p, i, x, y) {
  const out = [];
  let px = x;
  let py = y;
  for (let k = 1; k <= CHORDS; k++) {
    const nx = bezier(x, p[i + 1], p[i + 3], p[i + 5], k / CHORDS);
    const ny = bezier(y, p[i + 2], p[i + 4], p[i + 6], k / CHORDS);
    out.push(Math.hypot(nx - px, ny - py));
    px = nx;
    py = ny;
  }
  return out;
}

export function pathLengths(p) {
  const out = [];
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let total = 0;
  for (let i = 0; i < p.length; i += OP_LENGTH[p[i]]) {
    const [ex, ey] = p[i] === 3 ? [sx, sy] : endOf(p, i);
    let l = 0;
    if (p[i] === 0) {
      sx = ex;
      sy = ey;
    } else if (p[i] === 2) for (const chord of chordLengths(p, i, x, y)) l += chord;
    else l = Math.hypot(ex - x, ey - y);
    x = ex;
    y = ey;
    out.push(l);
    total += l;
  }
  return { each: out, total };
}

const endOf = (p, i) => [p[i + OP_LENGTH[p[i]] - 2], p[i + OP_LENGTH[p[i]] - 1]];

/** A piece that goes another way than the last one by so many radians lies behind a corner. */
const CORNER = 0.44;

/**
 * How many px before its end a path begins to go the way it ends in, but at most `most`. A piece
 * shorter than `least` goes nowhere, and a path that ends in a curve has no such place.
 */
export function straightEnd(p, least, most) {
  const { each } = pathLengths(p);
  const at = pathPoints(p);
  const ops = [];
  for (let i = 0; i < p.length; i += OP_LENGTH[p[i]]) ops.push(p[i]);
  const last = each.findLastIndex((long) => long >= least);
  if (last < 1 || ops[last] !== 1) return most;
  const wayOf = (k) => Math.atan2(at[k][1] - at[k - 1][1], at[k][0] - at[k - 1][0]);
  const isOther = (k) => Math.cos(wayOf(k) - wayOf(last)) < Math.cos(CORNER);
  let long = 0;
  for (let k = each.length - 1; k > 0 && long < most; k--) {
    if (each[k] >= least && (ops[k] !== 1 || isOther(k))) return long;
    long += each[k];
  }
  return most;
}

/** The first `len` px of a path, and where and in which direction it ends. */
export function firstPart(p, len) {
  const { each } = pathLengths(p);
  const out = [];
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let left = len;
  let dir = 0;
  for (let i = 0, k = 0; i < p.length; i += OP_LENGTH[p[i]], k++) {
    const op = p[i];
    const l = each[k];
    if (op === 0) {
      if (left <= 0) break;
      [sx, sy] = endOf(p, i);
      x = sx;
      y = sy;
      out.push(0, x, y);
      continue;
    }
    const [ex, ey] = op === 3 ? [sx, sy] : endOf(p, i);
    if (l > left) {
      const cut = op === 2 ? cutCurve(p, i, x, y, l, left) : cutLine(x, y, ex, ey, left / l);
      out.push(...cut.piece);
      return { path: out, x: cut.x, y: cut.y, dir: cut.dir };
    }
    if (l) dir = op === 2 ? Math.atan2(ey - p[i + 4], ex - p[i + 3]) : Math.atan2(ey - y, ex - x);
    for (let j = i; j < i + OP_LENGTH[op]; j++) out.push(p[j]);
    left -= l;
    x = ex;
    y = ey;
  }
  return { path: out, x, y, dir };
}

function cutLine(x0, y0, ex, ey, share) {
  const x = x0 + (ex - x0) * share;
  const y = y0 + (ey - y0) * share;
  return { piece: [1, x, y], x, y, dir: Math.atan2(ey - y0, ex - x0) };
}

function cutCurve(p, i, x0, y0, long, left) {
  const t = shareAt(chordLengths(p, i, x0, y0), left) ?? left / long;
  const L = (a, b) => a + (b - a) * t;
  const ax = L(x0, p[i + 1]);
  const ay = L(y0, p[i + 2]);
  const bx = L(p[i + 1], p[i + 3]);
  const by = L(p[i + 2], p[i + 4]);
  const cx = L(p[i + 3], p[i + 5]);
  const cy = L(p[i + 4], p[i + 6]);
  const dx = L(ax, bx);
  const dy = L(ay, by);
  const fx = L(bx, cx);
  const fy = L(by, cy);
  const x = L(dx, fx);
  const y = L(dy, fy);
  return { piece: [2, ax, ay, dx, dy, x, y], x, y, dir: Math.atan2(fy - dy, fx - dx) };
}

/** The parameter of a Bézier at which so much of its length is behind. */
function shareAt(list, length) {
  let before = 0;
  for (const [j, chord] of list.entries()) {
    if (before + chord >= length) return (j + (length - before) / chord) / CHORDS;
    before += chord;
  }
  return null;
}
