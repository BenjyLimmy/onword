// The stretches in which the film runs and nothing at all stands on the stage.
import { lineOf } from '../problems.js';
import { itemsOf } from './drawn-items.js';

const MOST_S = 0.5; // less than that is a cut
const LOOK_S = 0.25;
const EXACT_S = 0.02;
const SEEN = 0.05; // of its strength

const isEmpty = (film, t) =>
  !film
    .drawn(t)
    .flatMap(itemsOf)
    .some(({ alpha }) => alpha > SEEN);

/** The moment between two at which it changes whether something is there. */
function edge(film, from, to) {
  const before = isEmpty(film, from);
  let [low, high] = [from, to];
  while (high - low > EXACT_S) {
    const middle = (low + high) / 2;
    if (isEmpty(film, middle) === before) low = middle;
    else high = middle;
  }
  return high;
}

/** @returns {[number, number][]} from, to */
function emptyStretches(film) {
  const list = [];
  const end = film.duration - 0.02;
  let from = isEmpty(film, 0) ? 0 : null;
  for (let t = LOOK_S; t < end + LOOK_S; t += LOOK_S) {
    const [last, now] = [Math.min(t - LOOK_S, end), Math.min(t, end)];
    const empty = isEmpty(film, now);
    if (empty && from === null) from = edge(film, last, now);
    if (!empty && from !== null) {
      list.push([from, edge(film, last, now)]);
      from = null;
    }
  }
  if (from !== null) list.push([from, end]);
  return list.filter(([a, b]) => b - a > MOST_S);
}

/** A picture whose things all come later than it does, or one that is taken away before the next one is there. */
export function emptyScreens(film) {
  return emptyStretches(film).map(([from, to]) => {
    const picture = film.pictures.findLast((p) => p.t < to - EXACT_S);
    const next = film.cues.find((cue) => cue.t > from - 0.3 && cue.settled > to - 0.05);
    const line = lineOf(picture?.site) || next?.source || film.lines[0]?.line || 0;
    const when = `from ${from.toFixed(1)} to ${to.toFixed(1)} s nothing at all is on the screen`;
    const mend =
      'in the same cue write what brings the first thing before show(...), without { d }, then both come together; or show the picture later';
    return { line, t: from, text: `${when}: ${mend}` };
  });
}
