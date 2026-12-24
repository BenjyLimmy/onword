// 2 x 2 matrices, as [a, b, c, d] for [[a, b], [c, d]], and the way from one to the next.
import { clamp, mix, problem } from '../../part/index.js';
import { quote } from '../../problems.js';

export const IDENTITY = [1, 0, 0, 1];

export const multiply = ([a, b, c, d], [e, f, g, h]) => [
  a * e + b * g,
  a * f + b * h,
  c * e + d * g,
  c * f + d * h,
];

export const determinant = ([a, b, c, d]) => a * d - b * c;

export const inverse = (matrix) => {
  const [a, b, c, d] = matrix;
  const size = determinant(matrix);
  return [d / size, -b / size, -c / size, a / size];
};

const rotation = (angle) => [Math.cos(angle), -Math.sin(angle), Math.sin(angle), Math.cos(angle)];

export const transform = ([a, b, c, d], [x, y]) => [a * x + b * y, c * x + d * y];

/** Between two matrices, number by number. */
export const mixed = (from, to, p) => from.map((v, i) => mix(v, to[i], p));

/** Whether the straight way to a matrix would squash the plane on its way, as it does in a turn. */
function squashes(matrix) {
  const [a, b, c, d] = matrix;
  const end = determinant(matrix);
  // on the straight way the determinant is 1 + slope p + bend p²
  const bend = determinant([a - 1, b, c, d - 1]);
  const slope = a + d - 2;
  const lowest = bend > 1e-12 ? clamp(-slope / (2 * bend)) : 0;
  const least = Math.min(1, end, 1 + slope * lowest + bend * lowest * lowest);
  const isTurn = Math.abs(a - d) < 1e-9 && Math.abs(b + c) < 1e-9 && Math.abs(b) > 1e-9;
  return isTurn || least <= 0.8 * Math.min(1, end);
}

/**
 * The way from the plane as it is to what a matrix makes of it. Every point
 * goes straight to its new place, so that what the matrix leaves alone does
 * not move at all. Only where that would squash the plane does it go round:
 * by the angle of the matrix, while the rest of it grows in a straight line.
 */
export function wayTo(matrix) {
  if (determinant(matrix) <= 1e-9 || !squashes(matrix)) return (p) => mixed(IDENTITY, matrix, p);
  const [a, b, c, d] = matrix;
  const angle = Math.atan2(c - b, a + d);
  const rest = multiply(rotation(-angle), matrix);
  return (p) => multiply(rotation(angle * p), mixed(IDENTITY, rest, p));
}

const isRow = (row) => Array.isArray(row) && row.length === 2 && row.every(Number.isFinite);

/** A matrix as the author writes it, [[a, b], [c, d]]; null after telling what is wrong. */
export function readMatrix(rows) {
  if (Array.isArray(rows) && rows.length === 2 && rows.every(isRow)) return rows.flat();
  problem(`${quote(rows)} is not a matrix`, 'write its two rows: [[1, 1], [0, 1]]');
  return null;
}
