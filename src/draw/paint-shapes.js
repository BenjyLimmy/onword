// Draws a rectangle, a circle or a path on a canvas.
import { dashes, stroke, trace } from './paint-line.js';
import { rectPath } from './path.js';
import { firstPart, pathLengths } from './path-length.js';

export function paintRect(ctx, c, col) {
  const [, x, y, w, h, r, fill, line, lw] = c;
  if (fill) {
    // under a stroke the fill ends at its middle: its soft edge must not shine past the stroke
    const i = line ? lw / 2 : 0;
    ctx.fillStyle = col(fill);
    if (r > i) {
      ctx.beginPath();
      ctx.roundRect(x + i, y + i, w - 2 * i, h - 2 * i, r - i);
      ctx.fill();
    } else ctx.fillRect(x + i, y + i, w - 2 * i, h - 2 * i);
  }
  if (line) strokeRect(ctx, c, col);
}

function strokeRect(ctx, [, x, y, w, h, r, , line, lw, dash, up], col) {
  const m = lw / 2;
  const W = w - lw;
  const H = h - lw;
  const q = Math.max(0, r - m);
  stroke(ctx, col(line), lw, 0);
  if (up < 1) {
    const p = rectPath(x + m, y + m, W, H, q);
    const { total } = pathLengths(p);
    ctx.lineCap = 'round';
    trace(ctx, firstPart(p, total * up).path);
    if (dash) dashes(ctx, lw, dash, total, false);
  } else {
    ctx.beginPath();
    ctx.roundRect(x + m, y + m, W, H, q);
    if (dash) dashes(ctx, lw, dash, 2 * (W + H) - 8 * q + 2 * Math.PI * q, true, W / 2 - q);
  }
  ctx.stroke();
  if (dash) ctx.setLineDash([]);
}

/** So many steps from the middle to the rim: with fewer the eye sees rings where the slope changes. */
const LIGHT_STEPS = 32;

/** A colour that is strongest in the middle and nothing at the rim, and has no edge there. */
function light(ctx, x, y, r, css) {
  const [red, green, blue, alpha = 1] = css.match(/[\d.]+/g);
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (let i = 0; i <= LIGHT_STEPS; i++) {
    const left = 1 - i / LIGHT_STEPS;
    const share = left * left * (3 - 2 * left);
    gradient.addColorStop(1 - left, `rgba(${red},${green},${blue},${(alpha * share).toFixed(4)})`);
  }
  return gradient;
}

export function paintCircle(ctx, [, x, y, r, fill, line, lw, dash, up, fade], col) {
  // a ring that grows from nothing is smaller than its own line at first
  const inside = Math.max(0, r - lw / 2);
  if (fill) {
    ctx.fillStyle = fade ? light(ctx, x, y, r, col(fill)) : col(fill);
    ctx.beginPath();
    ctx.arc(x, y, line ? inside : r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!line) return;
  stroke(ctx, col(line), lw, up < 1);
  ctx.beginPath();
  ctx.arc(x, y, inside, -Math.PI / 2, Math.PI * (2 * up - 0.5));
  if (dash) dashes(ctx, lw, dash, 2 * Math.PI * inside, up === 1);
  ctx.stroke();
  if (dash) ctx.setLineDash([]);
}

export function paintPath(ctx, [, p, fill, line, lw, dash, up, cap], col) {
  if (fill) {
    ctx.fillStyle = col(fill);
    trace(ctx, p);
    ctx.fill();
  }
  if (!line) return;
  stroke(ctx, col(line), lw, cap);
  const total = up < 1 || dash ? pathLengths(p).total : 0;
  if (dash) {
    dashes(ctx, lw, dash, total, p[p.length - 1] === 3);
    ctx.lineCap = 'butt';
  }
  if (up < 1) trace(ctx, firstPart(p, total * up).path);
  else if (!fill || dash) trace(ctx, p);
  ctx.stroke();
  if (dash) ctx.setLineDash([]);
}
