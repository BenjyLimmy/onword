// The arrangement of a graph on a ring.

/** The ring is wider than high. */
export const RING_WIDTH = 1.3;
const LEAST_RADIUS_PX = 120;
const MOST_RADIUS_PX = 900;
/** Between two neighbours, beside or over each other. */
const GAP_PX = 90;

/** Clockwise from the top: `places` and the `radii` of the ring in every state. `k`: how much larger than it needs to be. */
export function ringPlaces(nodes, states, k) {
  const places = [];
  const radii = [];
  for (const { here, soon, size } of states) {
    const list = nodes.filter((node) => here.has(node.id) || soon?.has(node.id));
    const sizes = list.map((node) => size.get(node.id));
    const radius = leastRadius(sizes) * k;
    radii.push(radius);
    places.push(new Map(list.map((node, i) => [node.id, pointOnRing(i, list.length, radius)])));
  }
  return { places, radii };
}

function pointOnRing(i, count, radius) {
  if (count < 2) return [0, 0];
  const angle = -Math.PI / 2 + (i * 2 * Math.PI) / count;
  return [radius * RING_WIDTH * Math.cos(angle), radius * Math.sin(angle)];
}

function leastRadius(sizes) {
  const n = sizes.length;
  if (n < 2) return LEAST_RADIUS_PX;
  const boxAt = (i, radius) => {
    const { m, c } = sizes[i];
    const [x, y] = pointOnRing(i, n, radius);
    return { x: x - m[0], y: y - c[0], w: m[0] + m[1], h: c[0] + c[1] };
  };
  const isClear = (a, b) =>
    Math.max(b.x - a.x - a.w, a.x - b.x - b.w) > GAP_PX ||
    Math.max(b.y - a.y - a.h, a.y - b.y - b.h) > GAP_PX;
  let radius = LEAST_RADIUS_PX;
  const fits = () => sizes.every((_, i) => isClear(boxAt(i, radius), boxAt((i + 1) % n, radius)));
  while (radius < MOST_RADIUS_PX && !fits()) radius += 10;
  return radius;
}
