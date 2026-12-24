// Lines on a canvas: their stroke, their dashes, their path.
import { DASH } from './theme.js';

export function stroke(ctx, colour, lw, cap) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = lw;
  ctx.lineCap = cap ? 'round' : 'butt';
}

/** dashes: a whole number of them, so a closed line has no seam and an open one ends on a dash */
export function dashes(ctx, lw, kind, total, closed, start = 0) {
  const [on, off] = (Array.isArray(kind) ? kind : DASH).map((v) => v * lw);
  const period = on + off;
  if (closed) {
    const n = Math.max(4, Math.round(total / period / 4) * 4);
    const f = total / n / period;
    ctx.setLineDash([on * f, off * f]);
    ctx.lineDashOffset = (on * f) / 2 - start;
  } else {
    const n = Math.max(1, Math.round((total - on) / period));
    const f = total / (n * period + on);
    ctx.setLineDash([on * f, off * f]);
    ctx.lineDashOffset = 0;
  }
}

export function trace(ctx, p) {
  ctx.beginPath();
  for (let i = 0; i < p.length; ) {
    const op = p[i];
    if (op === 1) {
      ctx.lineTo(p[i + 1], p[i + 2]);
      i += 3;
    } else if (op === 0) {
      ctx.moveTo(p[i + 1], p[i + 2]);
      i += 3;
    } else if (op === 2) {
      ctx.bezierCurveTo(p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5], p[i + 6]);
      i += 7;
    } else {
      ctx.closePath();
      i++;
    }
  }
}
