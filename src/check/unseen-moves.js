// Movements that nobody sees, because what moves is not on the stage: written before show() in one cue, `pic.to({ pass: 4 }, { d: 5 }); show(pic);` is over when the picture comes.
import { bare, lineOf, lineText } from '../problems.js';
import { LAST } from '../time/index.js';

const LEAST_S = LAST.move; // who writes fewer seconds only wants it to be so
const ROUNDING_S = 0.001;

/** The picture that comes at the same word, or in the same place between two lines, and has it. */
const pictureWith = (film, { node, cue, t }) =>
  film.pictures.find(
    (picture) =>
      picture.t >= t - LAST.ahead &&
      (cue ? picture.cue === cue : !picture.cue) &&
      film.at(picture.t + LAST.enter, () => film.presence(node)) > 0,
  );

/** One note for each line on which it is written. */
export function movementsNotSeen(film) {
  const long = film.movedUnseen.filter(({ d }) => d > LEAST_S - ROUNDING_S);
  const byLine = Map.groupBy(long, ({ site }) => lineOf(site));
  return [...byLine].map(([line, [move]]) => {
    const { node, d, t } = move;
    const picture = pictureWith(film, move);
    const what = `${d.toFixed(1)} s of movement of ${bare(node, film, t)}`;
    if (!picture) {
      return {
        line,
        t,
        text: `${what}, and it is not on the stage then: nobody sees it. Write it where the picture is shown, or leave { d } out`,
      };
    }
    const shown = lineOf(picture.site);
    const at = shown === line ? '' : ` (line ${lineText(shown)})`;
    return {
      line,
      t: picture.t,
      text: `${what} stand before its show()${at}: they are over when the picture comes, and nobody sees them. Write it after show(), or leave { d } out if it only has to be so from the start`,
    };
  });
}
