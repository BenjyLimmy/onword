// In what a thing stands at a moment. A thing is a node of the film: a part, or a piece of one.
export const parentAt = (node, t) => node.homes.findLast((home) => home.t <= t)?.parent ?? null;

/** Whether the node is `other` at t, or stands in it, or was made for something that does. */
export function standsIn(node, other, t) {
  const all = other.nodes ?? [other];
  for (let n = node; n; n = parentAt(n, t) ?? n.owner ?? n.maker) if (all.includes(n)) return true;
  return false;
}

/** The same, going only by the places it had: not by what it was made for. */
export function hadPlaceIn(node, other, t) {
  for (let n = node; n; n = parentAt(n, t)) if (n === other) return true;
  return false;
}

/** The node itself or the nearest thing in which it stands now, whichever is first to pass the test, or null. */
export function nearest(node, test) {
  for (let n = node; n; n = n.home?.parent ?? n.owner ?? n.maker) if (test(n)) return n;
  return null;
}

/** Whether the node is `other`, or stands in it now. */
export const isInside = (node, other) => nearest(node, (n) => n === other) !== null;

export const isCarried = (node) => nearest(node, (n) => n.def.carrier) !== null;

/** What stands at a named place of a drawing is a part of its own, not a piece of the drawing. */
export const seatOf = (node, t) => {
  const up = parentAt(node, t);
  return up?.def.isSeat ? up : null;
};

/**
 * The part on the stage to which a piece belongs at t: the outermost that is no layout. What stands
 * in a column that a machine holds belongs to the machine.
 */
export function partOnStage(node, t) {
  let part = node;
  for (let up = parentAt(node, t); up && !up.def.overlay && !up.def.isSeat; up = parentAt(up, t))
    if (!up.def.layout) part = up;
  return part;
}

/** Everything in which the node stands at t, the nearest first. */
function placesOf(node, t) {
  const list = [];
  for (let up = parentAt(node, t); up; up = parentAt(up, t)) list.push(up);
  return list;
}

/** In a message, what is small is so on purpose: it is on its way. */
export const isInMessage = (node, t) => placesOf(node, t).some((n) => n.def.carrier);

/** What was laid on another thing, and goes there now or lies there. */
export const isLaid = (node, t) =>
  [node, ...placesOf(node, t)].some((n) => n.homes.findLast((home) => home.t <= t)?.on);

/** Two parts in one over() lie on each other on purpose, a scene and all others, and a drawing and what stands in it. */
export function areInOneOver(a, b, t) {
  if (a.def.scene || b.def.scene) return true;
  if (placesOf(b, t).includes(a) || placesOf(a, t).includes(b)) return true;
  return areLaidOver(a, b, t);
}

/** Two parts that an author laid over each other with over(), or one on the other. */
export function areLaidOver(a, b, t) {
  if (isLaid(a, t) || isLaid(b, t)) return true;
  const places = placesOf(b, t);
  return placesOf(a, t).some((n) => n.def.name === 'over' && places.includes(n));
}

/** What goes into a part or comes out of it is made small for this moment. */
export const isGoingIn = (film, node, t) =>
  !!node.def.inside && film.at(t, () => node.def.inside(node.read())) < 1;

const GROWS_S = 0.5;

/** A message grows where it leaves and shrinks where it lands. */
export function isGrowing(node, t) {
  if (!node.def.carrier) return false;
  const ways = (node.tracks.go?.keys ?? []).filter((key) => key.d);
  return ways.some((way) => {
    const end = way.t + way.d;
    const under = t > way.t - 0.1 && t < end + 0.1;
    return under && (t < way.t + GROWS_S || t > end - GROWS_S);
  });
}
