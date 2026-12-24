// Where in the picture a flight ends.

/**
 * @param flight one of `film.flights`
 * @param placeOf (node) => its place now, `film.place`
 * @returns {{ x, y, w, h, k }}
 */
export function landingOf({ to, seat, landed }, placeOf) {
  const place = placeOf(seat ?? to);
  if (!landed?.ends) return place;
  // a measured height ends as a height in a plot, not in the middle of the plot
  const [x0, y0, x1, y1] = landed.ends;
  return {
    x: place.x + Math.min(x0, x1) * place.k,
    y: place.y + Math.min(y0, y1) * place.k,
    w: Math.abs(x1 - x0),
    h: Math.abs(y1 - y0),
    k: place.k,
  };
}
