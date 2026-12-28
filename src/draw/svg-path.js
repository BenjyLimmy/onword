import { addArc, OP_LENGTH } from './path.js';

const NUMBERS_OF = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, a: 7, z: 0 };

/** A letter and the numbers behind it. The e in 9.2e-17, as a sine that should be 0 is written, is no letter. */
const COMMAND = /([a-zA-Z])((?:[^a-zA-Z]|(?<=[\d.])[eE](?=[-+]?\d))*)/g;
const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;

/** The outlines that the `d` of an SVG path describes, as steps of the pen. */
export function parse(d) {
  // `turn`: the last point that drew a curve towards it, for one that goes on smoothly
  const pen = { out: [], x: 0, y: 0, sx: 0, sy: 0, turn: null };
  for (const [, op, rest] of d.matchAll(COMMAND)) {
    const count = NUMBERS_OF[op.toLowerCase()];
    if (count === undefined) throw new Error(`pen: path command '${op}'`);
    const numbers = (rest.match(NUMBER) ?? []).map(Number);
    if (count) draw(pen, op, numbers, count);
    else close(pen);
  }
  return pen.out;
}

/** One command, which may be given numbers for several steps. */
function draw(pen, op, numbers, count) {
  const kind = op.toLowerCase();
  const isRelative = op === kind;
  for (let i = 0; i < numbers.length; i += count) {
    const step = numbers.slice(i, i + count);
    const ox = isRelative ? pen.x : 0;
    const oy = isRelative ? pen.y : 0;
    if (kind === 'm' && i === 0) move(pen, step[0] + ox, step[1] + oy);
    else DRAW[kind](pen, step, ox, oy);
    if (kind !== 'c' && kind !== 's') pen.turn = null;
  }
}

function close(pen) {
  pen.out.push(3);
  pen.x = pen.sx;
  pen.y = pen.sy;
}

function move(pen, x, y) {
  pen.x = x;
  pen.y = y;
  pen.sx = x;
  pen.sy = y;
  pen.out.push(0, x, y);
}

function line(pen, x, y) {
  pen.x = x;
  pen.y = y;
  pen.out.push(1, x, y);
}

function curve(pen, leave, [ax, ay, ex, ey], ox, oy) {
  pen.turn = [ax + ox, ay + oy];
  pen.x = ex + ox;
  pen.y = ey + oy;
  pen.out.push(2, ...leave, ...pen.turn, pen.x, pen.y);
}

/** More numbers after a move are lines. */
const DRAW = {
  m: (pen, a, ox, oy) => line(pen, a[0] + ox, a[1] + oy),
  l: (pen, a, ox, oy) => line(pen, a[0] + ox, a[1] + oy),
  h: (pen, a, ox) => line(pen, a[0] + ox, pen.y),
  v: (pen, a, _, oy) => line(pen, pen.x, a[0] + oy),
  c: (pen, a, ox, oy) => curve(pen, [a[0] + ox, a[1] + oy], a.slice(2), ox, oy),
  s(pen, a, ox, oy) {
    const [tx, ty] = pen.turn ?? [pen.x, pen.y];
    curve(pen, [2 * pen.x - tx, 2 * pen.y - ty], a, ox, oy);
  },
  q(pen, a, ox, oy) {
    const { x, y } = pen;
    const qx = a[0] + ox;
    const qy = a[1] + oy;
    const ex = a[2] + ox;
    const ey = a[3] + oy;
    const leave = [x + ((qx - x) * 2) / 3, y + ((qy - y) * 2) / 3];
    const reach = [ex + ((qx - ex) * 2) / 3, ey + ((qy - ey) * 2) / 3];
    pen.out.push(2, ...leave, ...reach, ex, ey);
    pen.x = ex;
    pen.y = ey;
  },
  a(pen, a, ox, oy) {
    const ex = a[5] + ox;
    const ey = a[6] + oy;
    addSvgArc(pen.out, [pen.x, pen.y], a, [ex, ey]);
    pen.x = ex;
    pen.y = ey;
  },
};

/** An arc of a circle, or of an ellipse: that is one of a circle in a plane which is turned and squeezed. */
function addSvgArc(out, from, [rx, ry, degrees, large, sweep], to) {
  const [wide, high] = [Math.abs(rx), Math.abs(ry)];
  if (!wide || !high) {
    out.push(1, ...to);
    return;
  }
  if (wide === high) {
    addCircleArc(out, from, wide, large, sweep, to);
    return;
  }
  const turn = (degrees * Math.PI) / 180;
  const [co, si] = [Math.cos(turn), Math.sin(turn)];
  const squeeze = ([x, y]) => [(x * co + y * si) / wide, (y * co - x * si) / high];
  const round = [];
  addCircleArc(round, squeeze(from), 1, large, sweep, squeeze(to));
  for (let i = 0; i < round.length; i += OP_LENGTH[2]) {
    out.push(2);
    for (let j = i + 1; j < i + OP_LENGTH[2]; j += 2) {
      const [x, y] = [round[j] * wide, round[j + 1] * high];
      out.push(x * co - y * si, x * si + y * co);
    }
  }
}

function addCircleArc(out, [x0, y0], least, large, sweep, [x1, y1]) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.hypot(dx, dy);
  if (!d) return;
  const r = Math.max(least, d / 2);
  const h = Math.sqrt(Math.max(0, r * r - (d * d) / 4)) * (large === sweep ? -1 : 1);
  const cx = (x0 + x1) / 2 - (dy / d) * h;
  const cy = (y0 + y1) / 2 + (dx / d) * h;
  const a0 = Math.atan2(y0 - cy, x0 - cx);
  let a1 = Math.atan2(y1 - cy, x1 - cx);
  if (sweep && a1 < a0) a1 += Math.PI * 2;
  if (!sweep && a1 > a0) a1 -= Math.PI * 2;
  addArc(out, cx, cy, r, a0, a1);
}
