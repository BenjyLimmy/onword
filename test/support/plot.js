// Axes to test with, and where their pieces lie at the moment of film.at(), in px of the axes.
import { frameValues } from '../../src/parts/axes/word-places.js';
/** The window that y = x² fills from corner to corner. */
export const SQUARE_WINDOW = { x: [0, 6], y: [0, 36] };
export const square = (x) => x * x;

/** The plot: its edges x0, x1, y0 (below) and y1, and the ways toX() and toY() from numbers to px. */
export const plotNow = (film, ax) => frameValues(ax, film.pen());

/** A curve: its height f(x), and from where (lo) to where (hi) it is drawn. */
export const curveNow = (film, curve) =>
  curve.def.placeAlong.call(curve, curve.read(), plotNow(film, curve.home.parent));

/** The box round what a piece draws, from the upper left corner of the plot. */
export function bodyNow(film, piece) {
  plotNow(film, piece.home.parent);
  const [x, y, w, h] = piece.def.body.call(piece);
  return { x, y, w, h };
}
