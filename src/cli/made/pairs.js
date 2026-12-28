// Two films side by side at their places, the old one at the left.
import { drawn, framesAt, save } from './sheets.js';

/** So many places to a sheet. */
const PAIRS = { width: 620, rows: 4 };
const MOST_PLACES = 24;

/** Both at these places, with a frame round what differs. */
async function pairsAt(view, { fresh, old }, places) {
  const { width } = PAIRS;
  const [before, after] = [places.map(({ oldT }) => oldT), places.map(({ t }) => t)];
  const olds = await framesAt(view, old, before, { width, as: 'old' });
  const news = await framesAt(view, fresh, after, { width, as: 'new' });
  return places.flatMap(({ box }, i) => [olds[i], news[i]].map((frame) => ({ ...frame, box })));
}

/**
 * Draws the first places on sheets of this name.
 * @param {{ t: number, oldT: number, box?: number[] }[]} all the second of each place in either film, and what is framed there
 */
export async function savePairs(view, found, all, { folder, name }) {
  const places = all.slice(0, MOST_PLACES);
  for (let at = 0; at < places.length; at += PAIRS.rows) {
    const frames = await pairsAt(view, found, places.slice(at, at + PAIRS.rows));
    await save(folder, `${name}-${at / PAIRS.rows + 1}`, await drawn(view, frames, 2));
  }
  if (all.length > places.length) {
    console.log(`the sheets show the first ${places.length} of ${all.length} places`);
  }
}
