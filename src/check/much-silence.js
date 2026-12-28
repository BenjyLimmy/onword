// How much of a film is silent. Each rest has its reason where it stands, so only the whole film shows that there are too many.
import { lineText } from '../problems.js';

/** Finished films are silent for 27 to 33 % of their time. */
const MOST = 0.35;
const LONG_S = 2.5;
const NAMED = 5;
const HEARD_S = 0.25; // so long a last word is still in the ear, as its subtitle stands
const BY_ITSELF =
  '. A pause() before a new picture counts from the last word, also where the picture has stood for long: film(title, { rest: 1.4 }, ...) adds only what is missing';
const WHOLE_FILM_S = 60; // in less than that one pause is much

/** The rests between two lines, with the times to think and the cards. */
function restsOf(film) {
  return film.lines.slice(1).map(({ words, line }, i) => {
    const [from, until] = [film.lines[i].words.at(-1).end + HEARD_S, words[0].start];
    const isIn = (t) => t > from - HEARD_S - 0.01 && t < until;
    const card = film.chapters.findIndex(({ t }) => isIn(t));
    const isToThink = film.rests.some((rest) => rest.isToThink && isIn(rest.from));
    return { from, seconds: Math.max(0, until - from), line, card, isToThink };
  });
}

/** @returns {{ line, t, text, fix }[]} one, for the whole film */
export function muchSilence(film) {
  const rests = restsOf(film);
  const share = rests.reduce((sum, { seconds }) => sum + seconds, 0) / film.duration;
  if (film.duration < WHOLE_FILM_S || share <= MOST) return [];
  const longest = rests
    .filter(({ isToThink }) => !isToThink)
    .sort((a, b) => b.seconds - a.seconds)
    .slice(0, NAMED);
  const each = longest.map(
    ({ from, seconds, line, card }) =>
      `${seconds.toFixed(1)} s at ${from.toFixed(1)} s (${card < 0 ? `before line ${lineText(line)}` : `the card of part ${card + 1}`})`,
  );
  const long = rests.filter(({ seconds }) => seconds > LONG_S).length;
  return [
    {
      line: longest[0].line,
      t: longest[0].from,
      text: `nobody speaks for ${Math.round(share * 100)} % of the film; 27 to 33 % are usual. ${long} rests are over ${LONG_S} s; the longest that no think() asks for: ${each.join(', ')}`,
      fix: `let what comes in a rest come earlier, at a word, and take out the pause() or rest() behind it${film.pictureRest ? '' : BY_ITSELF}`,
    },
  ];
}
