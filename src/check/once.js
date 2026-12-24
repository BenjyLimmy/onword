/** Makes `make` run once for each film: what it gives is kept as long as the film is. */
export function oncePerFilm(make) {
  const kept = new WeakMap();
  return (film) => {
    if (!kept.has(film)) kept.set(film, make(film));
    return kept.get(film);
  };
}
