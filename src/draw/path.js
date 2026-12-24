// Flat paths: 0 M x y, 1 L x y, 2 C x1 y1 x2 y2 x y, 3 Z, all in one array of numbers.

const ROUND = 0.5522847498;

export const OP_LENGTH = [3, 3, 7, 1];

export function addArc(out, cx, cy, r, a0, a1) {
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2) - 1e-9));
  const s = (a1 - a0) / n;
  const k = (4 / 3) * Math.tan(s / 4) * r;
  for (let i = 0; i < n; i++) {
    const p = a0 + s * i;
    const q = p + s;
    const cp = Math.cos(p);
    const sp = Math.sin(p);
    const cq = Math.cos(q);
    const sq = Math.sin(q);
    const from = [cx + r * cp - k * sp, cy + r * sp + k * cp];
    const to = [cx + r * cq + k * sq, cy + r * sq - k * cq];
    out.push(2, ...from, ...to, cx + r * cq, cy + r * sq);
  }
}

/** A flat path for an arc, angles in turns from twelve o'clock, clockwise. */
export function arc(cx, cy, r, from, to) {
  const a0 = (from - 0.25) * Math.PI * 2;
  const a1 = (to - 0.25) * Math.PI * 2;
  const out = [0, cx + r * Math.cos(a0), cy + r * Math.sin(a0)];
  addArc(out, cx, cy, r, a0, a1);
  return out;
}

export function rectPath(x, y, w, h, r) {
  if (r <= 0) return [0, x, y, 1, x + w, y, 1, x + w, y + h, 1, x, y + h, 3];
  const right = x + w;
  const low = y + h;
  const out = [0, x + r, y];
  out.push(1, right - r, y);
  out.push(2, right - r + r * ROUND, y, right, y + r - r * ROUND, right, y + r);
  out.push(1, right, low - r);
  out.push(2, right, low - r + r * ROUND, right - r + r * ROUND, low, right - r, low);
  out.push(1, x + r, low);
  out.push(2, x + r - r * ROUND, low, x, low - r + r * ROUND, x, low - r);
  out.push(1, x, y + r);
  out.push(2, x, y + r - r * ROUND, x + r - r * ROUND, y, x + r, y);
  out.push(3);
  return out;
}

export function pathThrough(points, { closed, smooth, radius = 0 }) {
  const out = [0, points[0][0], points[0][1]];
  if (smooth && points.length > 2) curves(out, points, closed);
  else corners(out, points, radius);
  if (closed) out.push(3);
  return out;
}

/** A Catmull-Rom curve through every point, written as Béziers. */
function curves(out, points, closed) {
  const n = points.length;
  const at = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1);
    const b = at(i);
    const c = at(i + 1);
    const d = at(i + 2);
    const leave = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
    const reach = [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6];
    out.push(2, ...leave, ...reach, c[0], c[1]);
  }
}

function corners(out, points, radius) {
  const last = points.length - 1;
  for (let i = 1; i <= last; i++) {
    const [x, y] = points[i];
    const rounded = radius && i < last && corner(points[i - 1], points[i], points[i + 1], radius);
    if (rounded) out.push(...rounded);
    else out.push(1, x, y);
  }
}

/** The way round a corner, or null where its sides are too short to round it. */
function corner([px, py], [x, y], [qx, qy], radius) {
  const a = Math.hypot(x - px, y - py);
  const b = Math.hypot(qx - x, qy - y);
  const r = Math.min(radius, a / 2, b / 2);
  if (!(r > 0.5)) return null;
  const ax = x + ((px - x) * r) / a;
  const ay = y + ((py - y) * r) / a;
  const bx = x + ((qx - x) * r) / b;
  const by = y + ((qy - y) * r) / b;
  const leave = [ax + (x - ax) * ROUND, ay + (y - ay) * ROUND];
  const reach = [bx + (x - bx) * ROUND, by + (y - by) * ROUND];
  return [1, ax, ay, 2, ...leave, ...reach, bx, by];
}

export const pathPoints = (p) => {
  const out = [];
  for (let i = 0; i < p.length; i += OP_LENGTH[p[i]]) {
    const end = i + OP_LENGTH[p[i]];
    if (p[i] !== 3) out.push([p[end - 2], p[end - 1]]);
  }
  return out;
};

export function reversedPath(p) {
  const at = pathPoints(p);
  const out = [0, ...at[at.length - 1]];
  const ops = [];
  for (let i = 0; i < p.length; i += OP_LENGTH[p[i]]) if (p[i] === 1 || p[i] === 2) ops.push(i);
  let k = at.length - 1;
  for (const i of ops.reverse()) {
    k--;
    const [x, y] = at[k];
    if (p[i] === 1) out.push(1, x, y);
    else out.push(2, p[i + 3], p[i + 4], p[i + 1], p[i + 2], x, y);
  }
  return out;
}
