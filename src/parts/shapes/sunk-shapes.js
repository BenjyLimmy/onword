// The shapes that have sunk into a circle: every slice keeps the colour of the one it lay under.
import { middleBetween, rotate } from './points.js';
import { contains } from './polygons.js';

/**
 * Which of the shapes lies over a slice: `at(half, along)` gives
 * its number, -1 for none, for a place 0 to 1 along the rim.
 */
export function sunkShapes(circle, shapes) {
  const form = circle.form();
  const centre = circle.end();
  const rings = shapes.map((shape) => {
    const { x, y, a } = shape.end();
    return shape.def.outline.call(shape, shape.read()).rings[0].map((point) => {
      const [turnedX, turnedY] = rotate(point, a);
      return [turnedX + x, turnedY + y];
    });
  });
  const hues = shapes.map(({ tracks }, i) => ({
    hue: tracks.as.target() ?? 'line',
    alpha: tracks.fill.target() >= 1 ? 0.85 : [0.22, 0.42][i % 2],
  }));
  const known = new Map();
  const at = (half, along) => {
    const key = half * 2 + along;
    if (!known.has(key)) {
      const { rim, tips } = form.halves[half];
      const i = Math.min(form.T - 1, Math.floor(along * form.T));
      const [x, y] = middleBetween(rim[i], tips[i]);
      const point = [x + centre.x, y + centre.y];
      known.set(
        key,
        rings.findIndex((ring) => contains(ring, point)),
      );
    }
    return known.get(key);
  };
  return { hues, at };
}
