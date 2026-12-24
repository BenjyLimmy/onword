// What a focus is about, beside the things it is on.

import { isNamed, names, wordsSaid } from './names.js';

const NOT_SPOKEN_OF = ['mark', 'focus', 'camera', 'leave', 'show'];

/** The parts that change during a focus, and those that are named in it. */
export function aboutDuring(film, { from, until, things }) {
  const to = until === Infinity ? film.duration : until;
  const about = new Set();
  for (const { node, t, d, kind, passing } of film.events) {
    const isThen = t < to && t + d > from + 0.1;
    if (node && isThen && !passing && !NOT_SPOKEN_OF.includes(kind)) about.add(node);
  }
  const said = wordsSaid(film, from - 0.1, to);
  if (!said) return about;
  // a name that a thing in focus bears too means that one, not its like
  const own = new Set(things.flatMap((x) => namesWithin(x, from)));
  for (const n of film.nodes) {
    if (!n.homes.length || about.has(n)) continue;
    if (names(n).some((name) => !own.has(name) && isNamed(name, said))) about.add(n);
  }
  return about;
}

const namesWithin = (node, t) => [
  ...names(node),
  ...node.members.target(t).flatMap((kid) => namesWithin(kid, t)),
];
