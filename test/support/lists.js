// Reads the lists and tables of a built film.
import { textsAt } from './probe.js';

/** Words during which something can move, and be looked at. */
export const FILLER = 'and there is some time to look at it';

/** Those of these words that are on the screen, from the top down. */
export const orderDown = (film, t, words) =>
  textsAt(film, t)
    .filter((item) => words.includes(item.text))
    .sort((one, other) => one.y0 - other.y0)
    .map((item) => item.text);

/** The rings round pieces of a part, in the order in which they come. */
export const marksOn = (film, part) => film.marks.filter((mark) => mark.target?.within?.(part));
