// The outline of a term at the width it has.
import { parse } from '../../../draw/index.js';
import { clamp } from '../../../part/index.js';

/** How many numbers each step of a path has, its kind among them: move, line, curve, close. */
const STEP_LENGTHS = [3, 3, 7, 1];
const parsedPaths = new Map();

/** Its left part keeps its shape and its long tail is cut, or all of it is stretched. */
export function glyphOutline({ d, unit, align, viewWidth, from, to }, w, px) {
  if (!parsedPaths.has(d)) parsedPaths.set(d, parse(d));
  const path = parsedPaths.get(d);
  const scale = unit * px;
  const place = {
    all: (x) => (x / viewWidth) * w,
    xMax: (x) => w - (viewWidth - x) * scale,
    xMid: (x) => w / 2 + (x - viewWidth / 2) * scale,
  }[align];
  const xOf = place ?? ((x) => x * scale);
  const outline = path.slice();
  for (let i = 0; i < path.length; i += STEP_LENGTHS[path[i]]) {
    for (let j = i + 1; j < i + STEP_LENGTHS[path[i]]; j += 2) {
      const x = xOf(path[j]);
      outline[j] = align === 'all' ? x : clamp(x, from * w, to * w);
      outline[j + 1] = path[j + 1] * scale;
    }
  }
  return outline;
}
