import { placeAt } from './probe.js';

/** Where a number of a ruler lies at second t, in px of the frame. */
export function xOnRuler(film, ruler, number, t) {
  const place = placeAt(film, ruler, t);
  return film.at(t, () => {
    film.place(ruler);
    film.extent(ruler);
    return place.x + ruler.s.x(number) * place.k;
  });
}
