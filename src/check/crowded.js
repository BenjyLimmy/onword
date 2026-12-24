// Pictures with more named things than anybody keeps in mind.
import { lineOf } from '../problems.js';
import { parentAt } from './where.js';

/** So many named things a picture can have. */
export const MOST_THINGS = 12;
const COUNTED = 'box text cells custom row col grid over list table code'.split(' ');

/** Whether a part counts at t: what is pale, an outline, or an item of a list does not. */
function counts(film, node, t) {
  const { nodes, def, homes, tracks } = node;
  if (nodes || def.carrier || def.overlay || !COUNTED.includes(def.name)) return false;
  if (!homes.length || homes[0].t > t || film.presence(node) <= 0.5) return false;
  if (def.layout && !node.framedAt(t)) return false;
  if (tracks.out?.target(t) > 0.5 || tracks.state?.target(t) === 'ghost') return false;
  const up = parentAt(node, t);
  return !up || up.def.layout;
}

/** The names that can be read at t, each once. */
const namesAt = (film, t) =>
  film.at(t, () => {
    const names = new Set();
    for (const node of film.nodes) {
      if (!counts(film, node, t)) continue;
      const own = typeof node.text === 'string' ? node.text : '';
      const name = String(node.tracks.label?.target(t) || own).trim();
      if (/\p{L}{2}/u.test(name) && name.length < 40) names.add(name.toLowerCase());
    }
    return [...names];
  });

/** @param all the steps @returns {{ t, line, names: string[] }[]} the moment with the most names in each picture that has too many */
export function crowdedPictures(film, all) {
  return film.pictures.flatMap(({ t: from, site }, i) => {
    const to = (film.pictures[i + 1]?.t ?? film.duration) - 0.05;
    let names = [];
    let t = from;
    for (const time of [from + 0.8, ...all.map((step) => step.end)]) {
      if (time < from || time >= to) continue;
      const now = namesAt(film, Math.min(time + 0.1, to));
      if (now.length > names.length) [names, t] = [now, time];
    }
    if (names.length <= MOST_THINGS) return [];
    const step = all.findLast((s) => s.t <= t && s.end > from);
    return [{ t, line: step?.line ?? lineOf(site), names }];
  });
}
