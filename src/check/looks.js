// The looks that the checks take at a film one after the other, and in which of them something changes.
import { oncePerFilm } from './once.js';

export const LOOK_S = 0.05; // from one look to the next

/** The numbers of the looks at which something changes or goes on by itself, in their order. */
export const looksInChange = oncePerFilm((film) => {
  const looks = new Set();
  const all = [
    ...film.events.map(({ t, d }) => [t, t + d]),
    ...film.flows.map(({ t, until }) => [t, until ?? film.duration]),
  ];
  for (const [from, to] of all) {
    const last = Math.min(to, film.duration - LOOK_S);
    for (let i = Math.floor(from / LOOK_S); i * LOOK_S <= last; i++) looks.add(i);
  }
  return [...looks].sort((a, b) => a - b);
});
