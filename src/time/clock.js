// The moment at which values are read.

/**
 * What "now" means when a value is read. While the body of a film runs, `settled` is true and now
 * is the end of everything written so far; while a frame is drawn it is that frame. `id` changes
 * with every move of the clock, so a result can be kept for as long as the clock stands still.
 */
export const clock = { t: Infinity, settled: true, id: 1 };
export const setClock = (t, settled = false) => {
  clock.t = t;
  clock.settled = settled;
  clock.id++;
};
