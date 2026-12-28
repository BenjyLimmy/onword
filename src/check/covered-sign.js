// The sign for time to think stands in one corner for the whole film: the rests in which it lies on something there.
import { lineOf, lineText, short } from '../problems.js';

const ROOM_PX = 190; // from the edges of the screen
const MOST = 5; // rests that are told of

const nameOf = ([x, y]) => `${y > 540 ? 'bottom' : 'top'} ${x > 960 ? 'right' : 'left'}`;

/** One note with all of them, those first in which a word is under it. */
export function coveredSigns(film) {
  const count = film.rests.filter((rest) => rest.isToThink).length;
  if (!count) return [];
  const { corner, covered } = film.thinkSign();
  if (!covered.length) return [];
  const all = [...covered].sort((a, b) => Number(!!b.word) - Number(!!a.word));
  const each = all.slice(0, MOST).map(({ rest, word }) => {
    const on = word ? `on "${short(word)}"` : 'on something';
    return `${on} at ${rest.from.toFixed(1)} s (line ${lineText(lineOf(rest.site))})`;
  });
  const more = all.length > MOST ? ` and ${all.length - MOST} more` : '';
  const text = `the sign of think() lies ${each.join(', ')}${more}. It stands in one corner for the whole film, here the ${nameOf(corner)}: keep ${ROOM_PX} px free there while the viewer thinks`;
  return [{ line: lineOf(all[0].rest.site), t: all[0].rest.from, text }];
}
