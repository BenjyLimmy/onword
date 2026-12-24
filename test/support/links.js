// Reads the links of a built film, and what is sent on them.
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
