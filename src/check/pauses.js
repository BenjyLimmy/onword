// A pause() that changes nothing, because as much time passes at that place anyway: before a new picture, or before the other voice.
import { lineOf, lineText } from '../problems.js';

const ADDS_S = 0.1; // less is heard by nobody
const MORE_S = 1; // that the author wanted
const MOST = 6; // places that are told of
const TAIL_S = 0.2; // from the end of a pause to the first word

const inShort = (seconds) => String(Math.round(seconds * 10) / 10);

/** One note with all of them. */
export function pausesForNothing(film) {
  const places = film.rests
    .filter((rest) => rest.adds < ADDS_S)
    .map(({ from, until, site }) => {
      const next = film.lines.findIndex(({ start }) => start > from);
      const begins = film.lines[next].words[0].start;
      const silent = begins - film.lines[next - 1].words.at(-1).end;
      return { t: from, line: lineOf(site), given: until - from, passes: begins - from, silent };
    });
  if (!places.length) return [];
  const [{ t, line, passes }] = places;
  const each = places
    .slice(0, MOST)
    .map(
      ({ given, line: at, silent }) =>
        `pause(${inShort(given)}) on line ${lineText(at)} (${silent.toFixed(1)} s)`,
    );
  const more = places.length > MOST ? ` and ${places.length - MOST} more` : '';
  const longer = inShort(passes + MORE_S - TAIL_S);
  const text = `${each.join(', ')}${more} add${places.length > 1 ? '' : 's'} nothing: so long nobody speaks there anyway, for a new picture or before the other voice. It counts from the last word or movement on: for a second more write pause(${longer}), or leave it out`;
  return [{ line, t, text }];
}
