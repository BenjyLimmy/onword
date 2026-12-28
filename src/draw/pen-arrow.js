// Records an arrow: its line, and its head on the front of it.
import { clampShare, fromTheme, strokeWidth } from './arguments.js';
import { pathThrough, reversedPath } from './path.js';
import { firstPart, pathLengths, straightEnd } from './path-length.js';
import { RADIUS } from './theme.js';

/** An arrowhead, in stroke widths. */
const HEAD = { long: 4.6, wide: 4.2, back: 0.8 };

export function drawArrow(pen, points, style) {
  const { head = 'end', ...st } = { stroke: 'ink', ...style, fill: undefined };
  const up = st.upTo === undefined ? 1 : clampShare(st.upTo);
  const lw = strokeWidth(st.width);
  if (!lw) return pen;
  if (up <= 0 || points.length < 2) return pen;
  const whole = pathThrough(points, { ...st, radius: fromTheme(RADIUS, 'radius', st.radius, 0) });
  const total = pathLengths(whole).total;
  if (head === 'none' || total < 1) return pen.path(whole, st);
  const len = total * up;
  const long = Math.min(lw * HEAD.long, len * 0.6);
  const k = long / (lw * HEAD.long);
  if (len < lw * HEAD.long) return pen;
  const tip = firstPart(whole, len);
  // behind a last piece that is shorter than its head lies a corner: the head does not lean into it
  const under = straightEnd(whole, lw, long * HEAD.back);
  const shaft = firstPart(whole, Math.max(0.01, len - under));
  let from = shaft.path;
  if (head === 'both')
    from = firstPart(reversedPath(from), Math.max(0.01, len - under - long * HEAD.back)).path;
  pen.path(from, { ...st, upTo: 1, cap: head === 'both' ? 'flat' : undefined });
  const isPoint = tip.x === shaft.x && tip.y === shaft.y;
  const dir = isPoint ? tip.dir : Math.atan2(tip.y - shaft.y, tip.x - shaft.x);
  drawHead(pen, tip.x, tip.y, dir, lw * k, st.stroke);
  if (head === 'both') {
    const [a, b] = points;
    drawHead(pen, a[0], a[1], Math.atan2(a[1] - b[1], a[0] - b[0]), lw * k, st.stroke);
  }
  return pen;
}

function drawHead(pen, x, y, dir, lw, colour) {
  const c = Math.cos(dir);
  const s = Math.sin(dir);
  const j = lw * 0.7; // rounds the three corners
  const l = lw * HEAD.long;
  const w = (lw * HEAD.wide) / 2;
  const at = (a, b) => [x + c * a - s * b, y + s * a + c * b];
  const tip = at(-j * 0.75, 0);
  const up = at(-l + j / 2, -w + j / 2);
  const dn = at(-l + j / 2, w - j / 2);
  return pen.path([0, ...tip, 1, ...up, 1, ...dn, 3], {
    fill: colour,
    stroke: colour,
    width: j,
  });
}
