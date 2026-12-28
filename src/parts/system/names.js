// Which thing, place or line of a system a name means.

import { problem } from '../../part/index.js';
import { near, quote } from '../../problems.js';

/** What a name can mean: { name, path, thing, place, line }. An end of a way is one of these too. */
export function namesIn({ things }) {
  const inside = things.flatMap((thing) => [
    ...thing.places.map((place) => ({ name: place.tracks.name.first, thing, place })),
    ...thing.lines.map((line) => ({ name: line.text, thing, line })),
  ]);
  return [
    ...things.map((thing) => ({ name: nameOf(thing), path: nameOf(thing), thing })),
    ...inside
      .filter(({ name }) => name)
      .map((end) => ({ ...end, path: `${nameOf(end.thing)}/${end.name}` })),
  ];
}

export const nameOf = (thing) => String(thing.tracks.name.first);

/** What a name of a system means, or null; the author is told what is wrong. `allows`: what may be meant here. */
export function endCalled(system, name, allows = () => true) {
  const ends = namesIn(system).filter(allows);
  const found = ends.filter((end) => end.name === name);
  const one = found.find(({ place, line }) => !place && !line) ?? found[0];
  if (one && (found.length === 1 || (!one.place && !one.line))) return one;
  if (one) {
    problem(
      `${quote(name)} is in ${system.title} ${found.length} times`,
      `write ${found.map(({ path }) => quote(path)).join(' or ')}`,
    );
    return one;
  }
  const byPath = ends.find(({ path }) => path === name);
  if (byPath) return byPath;
  problem(
    `${system.title} has no ${quote(name)}`,
    `it has ${near(
      name,
      ends.map((end) => end.name),
    )
      .map(quote)
      .join(', ')}`,
  );
  return null;
}

/** What an author can point at: a thing or a place. */
export const canPointAt = ({ line }) => !line;
