// The two grids of a plane: the one that stays, and the one a matrix moves.
import { clamp, smooth } from '../../part/index.js';
import { paler } from '../shared/strokes.js';

const MOST_LINES = 40;
/** Lines closer than this fall together, and are not drawn as a surface. */
const LEAST_APART_PX = 7;

/** The grid that stays; its axes are darker as long as nothing has moved (`moved` is 0). */
export function drawStillGrid(pen, { w, h, unit }, moved) {
  const cx = w / 2;
  const cy = h / 2;
  const across = Math.ceil(cx / unit);
  const up = Math.ceil(cy / unit);
  const thin = { stroke: 'line', width: 'hair', cap: 'flat' };
  const axis = { stroke: 'line', width: 4, cap: 'flat' };
  for (let i = -across; i <= across; i++) {
    if (i) pen.line(cx + i * unit, 0, cx + i * unit, h, thin);
  }
  for (let i = -up; i <= up; i++) {
    if (i) pen.line(0, cy + i * unit, w, cy + i * unit, thin);
  }
  for (const ends of [
    [cx, 0, cx, h],
    [0, cy, w, cy],
  ]) {
    pen.line(...ends, axis);
    pen.group({ alpha: 1 - moved }, () => pen.line(...ends, { ...axis, stroke: 'faint' }));
  }
}

/** Lines along `along` through every whole number of times `step`, as many as reach the window. */
function drawFamily(pen, { w, h, unit, m }, hue, step, along) {
  const [a, b, c, d] = m;
  const length = Math.hypot(...along);
  if (length < 1e-6) return;
  const reach = Math.hypot(w / 2, h / 2) / unit;
  const apart = Math.abs(a * d - b * c) / length;
  const count = apart > 1e-6 ? Math.min(MOST_LINES, Math.ceil(reach / apart)) : MOST_LINES;
  const strength = smooth(clamp((apart * unit - LEAST_APART_PX) / Math.min(36, unit * 0.5)));
  const thin = { stroke: paler(hue, 0.4 * strength), width: 'thin', cap: 'flat' };
  const axis = { stroke: paler(hue, 0.9), width: 'normal', cap: 'flat' };
  const direction = along.map((v) => v / length);
  for (let i = -count; i <= count; i++) {
    if (i && strength <= 0) continue;
    const through = step.map((v) => v * i);
    const back = -(through[0] * along[0] + through[1] * along[1]) / length;
    const nearest = through.map((v, j) => v + direction[j] * back); // to the middle of the window
    pen.line(
      w / 2 + (nearest[0] - direction[0] * reach) * unit,
      h / 2 - (nearest[1] - direction[1] * reach) * unit,
      w / 2 + (nearest[0] + direction[0] * reach) * unit,
      h / 2 - (nearest[1] + direction[1] * reach) * unit,
      i ? thin : axis,
    );
  }
}

/** What the matrix `s.m` makes of the grid: lines through the images of the whole numbers. */
export function drawMovedGrid(pen, s, hue) {
  const [a, b, c, d] = s.m;
  drawFamily(pen, s, hue, [a, c], [b, d]);
  drawFamily(pen, s, hue, [b, d], [a, c]);
}
