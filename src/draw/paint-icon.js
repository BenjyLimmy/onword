// Draws an icon on a canvas, whole or as far as it has come.
import { GRID, icons, STROKE } from './icons.js';
import { stroke, trace } from './paint-line.js';
import { firstPart, pathLengths } from './path-length.js';
import { parse } from './svg-path.js';

const shapesByName = new Map();
const linesByName = new Map();

function shapesOf(name) {
  if (!shapesByName.has(name)) {
    const { inside = '', lines = '', dots = '' } = icons[name];
    shapesByName.set(name, {
      inside: new Path2D(inside),
      lines: new Path2D(lines),
      dots: new Path2D(dots),
    });
  }
  return shapesByName.get(name);
}

function linesOf(name) {
  if (!linesByName.has(name)) {
    const path = parse(icons[name].lines ?? '');
    linesByName.set(name, { path, total: pathLengths(path).total });
  }
  return linesByName.get(name);
}

export function paintIcon(ctx, [, name, x, y, size, line, fill, up], col) {
  const f = size / GRID;
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(f, f);
  // large ones a little finer, so all look alike
  const lw = STROKE * Math.min(1, (96 / size) ** 0.25);
  drawIcon(ctx, name, col(line), fill ? col(fill) : null, up, lw);
  ctx.restore();
}

function drawIcon(ctx, name, line, fill, up, lw) {
  const { inside, lines, dots } = shapesOf(name);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(inside);
  }
  stroke(ctx, line, lw, true);
  if (up === 1) {
    ctx.stroke(lines);
    ctx.fillStyle = line;
    ctx.fill(dots);
    return;
  }
  const { path, total } = linesOf(name);
  if (total) {
    trace(ctx, firstPart(path, total * Math.min(1, up / 0.9)).path);
    ctx.stroke();
  }
  if (up > 0.8) {
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * (up - 0.8) * 5;
    ctx.fillStyle = line;
    ctx.fill(dots);
    ctx.globalAlpha = alpha;
  }
}
