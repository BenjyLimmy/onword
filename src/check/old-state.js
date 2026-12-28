// What comes back with a new picture as it was when it left, and changes only after that, though both stand at one word.
import { bare, lineOf, lineText } from '../problems.js';

const SEEN = 0.5; // of its strength
const SOON_S = 3; // what changes later than that after the picture is a step of its own
const JUST_S = 0.03;

const isThere = (film, node, t) => film.at(t, () => film.presence(node)) > SEEN;

/** Whether the viewer saw it in an earlier picture, and not in the last one. */
function comesBack(film, node, picture) {
  if (isThere(film, node, picture.t - JUST_S)) return false;
  return film.pictures.some(
    (p, i) => p.t < picture.t && isThere(film, node, (film.pictures[i + 1]?.t ?? 0) - JUST_S),
  );
}

/** Every place at which a part comes back so: { node, name, word, line, t }[]. */
function places(film) {
  return film.pictures.flatMap((picture) => {
    const { cue, t: from, site } = picture;
    if (!cue) return [];
    const late = film.events.filter(
      (e) =>
        e.kind === 'change' &&
        e.cue === cue &&
        !e.isUnseen &&
        e.t > from + JUST_S &&
        e.t < from + SOON_S &&
        comesBack(film, e.node, picture),
    );
    return [...new Set(late.map(({ node }) => node))].map((node) => ({
      node,
      name: bare(node, film, from + SOON_S),
      word: cue.word,
      line: lineOf(site) || cue.source,
      t: from,
    }));
  });
}

/** One note for each part, with all the places: it may be meant so, and is judged once. */
export function oldStates(film) {
  return [...Map.groupBy(places(film), ({ node }) => node).values()].map((all) => {
    const [{ name, line, t }] = all;
    const where = all.map((one) => `"${one.word}" (line ${lineText(one.line)})`).join(', ');
    const text = `${name} comes back as it was when it left, and changes only then, at ${where}: if it has changed meanwhile, write the change before show(...), in the same cue and with .set({ ... }): it is so from the start then`;
    return { line, t, text };
  });
}
