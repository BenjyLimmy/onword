// Reads the links of a built film, and what is sent on them.
import { inspect } from '../../src/draw/index.js';
import { momentsBetween, placeAt } from './probe.js';

/**
 * A link at second t: its `ways`, each a list of points [x, y] in its own px, the scale `k` of
 * these px, `turn` (1 while its arrowhead is at its beginning), and how far it is `marked`.
 */
export const lineAt = (film, line, t) => {
  film.frame(t);
  return { ...line.s };
};

/** The points of its first way, in px of the frame. */
export const wayAt = (film, line, t) => {
  const { ways, k } = lineAt(film, line, t);
  return ways[0].map(([x, y]) => [x * k, y * k]);
};

/** The last place at which a message can still be seen well. */
export const lastPlaceOf = (film, message) =>
  momentsBetween(0, film.duration, 0.03)
    .map((t) => placeAt(film, message, t))
    .findLast((place) => place.here > 0.9);

/**
 * What is seen of a message at t, without what a side hides: from `x0` to `x1`, and `share`, how much
 * of its colour is there: 0 while it is inside a thing.
 */
export const seenAt = (film, message, t) => {
  const entry = film.drawn(t).find(({ node }) => node === message);
  const face = (entry ? inspect([entry.op]) : [])
    .filter(({ alpha, x0, x1 }) => alpha > 0.02 && x1 - x0 > 0.5)
    .toSorted((a, b) => b.x1 - b.x0 - (a.x1 - a.x0))[0];
  return face ? { x0: face.x0, x1: face.x1, share: face.alpha } : { x0: 0, x1: 0, share: 0 };
};
