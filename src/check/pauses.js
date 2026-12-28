// A pause() that changes nothing, because as much time passes at that place anyway: before a new picture, or before the other voice.
import { lineOf, lineText } from '../problems.js';
import { silentByPause } from './silence.js';
import { steps } from './steps.js';

const ADDS_S = 0.1; // less is heard by nobody
const MORE_S = 1; // that the author wanted
const MOST = 6; // places that are told of
const TAIL_S = 0.2; // from the end of a pause to the first word
const SAME_S = 0.05;

const inShort = (seconds) => String(Math.round(seconds * 10) / 10);

/** How long everything stands in the picture that goes between these two moments; null when none goes. */
function standsIn(film, from, to) {
  const next = film.pictures.find(({ t }) => t > from - SAME_S && t < to);
  if (!next) return null;
  const before = film.events.filter(
    ({ t, passing, isUnseen }) => t < next.t - SAME_S && !passing && !isUnseen,
  );
  return next.t - Math.max(0, ...before.map(({ t, d }) => t + d));
}

/** One note with all of them. Not one of think(), which shows its sign, nor one without which the silence would be refused. */
export function pausesForNothing(film) {
  const short = film.rests.filter((rest) => rest.adds < ADDS_S && !rest.isToThink);
  if (!short.length) return [];
  const needed = silentByPause(film, steps(film));
  const places = short
    .map((rest) => ({ ...rest, next: film.lines.findIndex(({ start }) => start > rest.from) }))
    .filter(({ next }) => !needed.has(film.lines[next - 1]))
    .map(({ from, until, site, next }) => {
      const begins = film.lines[next].words[0].start;
      const said = film.lines[next - 1].words.at(-1).end;
      const facts = { silent: begins - said, stands: standsIn(film, said, begins) };
      return { t: from, line: lineOf(site), given: until - from, passes: begins - from, ...facts };
    });
  if (!places.length) return [];
  const [{ t, line, passes, stands: first }] = places;
  const each = places.slice(0, MOST).map(({ given, line: at, silent, stands }) => {
    const still =
      stands === null
        ? ''
        : `, and the picture stands still for ${stands.toFixed(1)} s until it goes`;
    return `pause(${inShort(given)}) on line ${lineText(at)} (nobody speaks for ${silent.toFixed(1)} s anyway${still})`;
  });
  const more = places.length > MOST ? ` and ${places.length - MOST} more` : '';
  const longer =
    first === null
      ? `for a second more write pause(${inShort(passes + MORE_S - TAIL_S)})`
      : 'for a picture that has to stand longer write rest(3) in its place, which counts from when everything in it stands';
  const text = `${each.join(', ')}${more} add${places.length > 1 ? '' : 's'} nothing: ${longer}, or leave it out`;
  return [{ line, t, text }];
}
