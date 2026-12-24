// Small sums with points, in units with y upwards.
export const RADIANS_PER_DEGREE = Math.PI / 180;

export const isPoint = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite);

/** A point turned by an angle against the clock, round another one. */
export const rotate = ([x, y], angle, [cx, cy] = [0, 0]) => {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos];
};

export function boundsOf(points) {
  const bounds = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const [x, y] of points) {
    bounds.x0 = Math.min(bounds.x0, x);
    bounds.y0 = Math.min(bounds.y0, y);
    bounds.x1 = Math.max(bounds.x1, x);
    bounds.y1 = Math.max(bounds.y1, y);
  }
  return bounds;
}

export const middleBetween = ([x0, y0], [x1, y1]) => [(x0 + x1) / 2, (y0 + y1) / 2];
export const middleOf = ({ x0, y0, x1, y1 }) => [(x0 + x1) / 2, (y0 + y1) / 2];

/** The middle of what an author names as a place: a point, a shape, several shapes. */
export function centreOf(x) {
  if (Array.isArray(x)) return x;
  if (x?.isMany)
    return middleOf(boundsOf(x.list.flatMap((shape) => shape.geometry().rings.flat())));
  if (x?.geometry) return middleOf(x.geometry().box);
  return x && 'x0' in x ? middleOf(x) : [0, 0];
}

/**
 * Where a move has brought a shape: straight on by `by`,
 * round a point by the angle `da`, or both at once.
 */
export const poseAlong = ({ from, da, round, by }, p) => {
  const [x, y] = round ? rotate([from.x, from.y], da * p, round) : [from.x, from.y];
  return { x: x + by[0] * p, y: y + by[1] * p, a: from.a + da * p };
};
