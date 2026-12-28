// The names of parts that a sentence says for the first time.
import { isNamed, names } from '../film/index.js';
import { oncePerFilm } from './once.js';
import { piecesOf } from './pieces.js';
import { story } from './story.js';

const UNNAMED = ['number', 'terminal', 'line', 'code', 'card'];
const SOON_S = 4; // a name counts when its part comes so soon after the sentence

/** Whether anything is drawn of it: a drawing of the film's own can be empty. */
export const isDrawn = (film, node, t) =>
  node.def.name !== 'custom' || film.at(t, () => piecesOf(film, node, film.place(node)).length > 0);

/** A name without its signs and without the s of the plural. */
const plain = (name) =>
  name
    .toLowerCase()
    .replace(/[^\p{L}]+/gu, ' ')
    .trim()
    .replace(/s$/, '');

/** @returns {Map<object, string[]>} the new names in each row of the storyboard */
export const newNames = oncePerFilm((film) => {
  const known = new Set();
  const nodes = film.nodes.filter(
    ({ homes, nodes, def }) =>
      homes.length && !nodes && !def.carrier && !UNNAMED.includes(def.name),
  );
  const namesIn = (row) => {
    const list = [];
    for (const node of nodes) {
      const [{ t }] = node.homes;
      if (t >= row.end + SOON_S || !isDrawn(film, node, t + 1)) continue;
      for (const name of names(node)) {
        const key = plain(name);
        if (key.length < 4 || known.has(key) || !isNamed(name, row.text)) continue;
        known.add(key);
        list.push(name);
      }
    }
    return list;
  };
  return new Map(story(film).map((row) => [row, namesIn(row)]));
});
