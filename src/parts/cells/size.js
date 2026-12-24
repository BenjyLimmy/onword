// How large a cell is: all that are seen together are
// equally large, so that two heaps can be compared.

import { rig } from '../../part/index.js';
import { clock } from '../../time/index.js';

/** What an author asks for by name. */
export const NAMED_PX = { s: 48, m: 76, l: 110, xl: 150 };

export const columnsFor = (n) => (n <= 6 ? n : Math.ceil(Math.sqrt(n * 1.6)));

export function sizeFor(n) {
  if (n <= 12) return 130;
  if (n <= 40) return 92;
  return n <= 150 ? 68 : 34;
}

export const homeAt = (node, t) => node.homes.findLast((home) => home.t <= t);
export const rootsOf = (picture) => [
  picture.root,
  ...(picture.roots ?? []).map(({ root }) => root),
];

/**
 * What holds a node at t, all the way out. Without a
 * place at t it counts as standing in its first one.
 */
function outermostOf(node, t) {
  let top = node;
  for (;;) {
    const home = homeAt(top, t) ?? top.homes[0];
    if (!home?.parent) return top;
    top = home.parent;
  }
}

/** The same, or null when it has no place at t. */
export function rootShownAt(node, t) {
  let top = node;
  while (homeAt(top, t)?.parent) top = homeAt(top, t).parent;
  return homeAt(top, t) ? top : null;
}

export const mostOf = ({ members }) =>
  Math.max(1, members.first.length, ...members.keys.map((key) => key.to.length));

/**
 * A function that says for each of `all` which one
 * stands for those that are ever in one picture with it.
 */
export function groupsOf(all, pictures) {
  const leader = new Map(all.map((node) => [node, node]));
  const leaderOf = (node) => {
    let at = node;
    while (leader.get(at) !== at) at = leader.get(at);
    return at;
  };
  pictures.forEach((picture, i) => {
    const until = pictures[i + 1]?.t ?? Infinity;
    const roots = rootsOf(picture);
    const isHere = (node) =>
      node.homes.some(
        (home, j) =>
          home.t < until &&
          (node.homes[j + 1]?.t ?? Infinity) > picture.t &&
          roots.includes(outermostOf(node, Math.max(home.t, picture.t))),
      );
    const [first, ...others] = all.filter(isHere);
    for (const node of others) leader.set(leaderOf(node), leaderOf(first));
  });
  return leaderOf;
}

/** The sizes of all cells of a film whose body has run: they hold for the whole film. */
const edgesOf = new WeakMap();

/** The size a node asks for: the smallest that any of those needs with which it is ever seen. */
export function edgeOf(node) {
  const { film } = rig;
  const known = edgesOf.get(film)?.get(node);
  if (known) return known;
  const all = film ? film.nodes.filter((x) => x.def === node.def && x.homes.length) : [];
  const leaderOf = groupsOf(all, film?.pictures ?? []);
  const smallest = new Map();
  for (const x of all) {
    const leader = leaderOf(x);
    smallest.set(leader, Math.min(smallest.get(leader) ?? Infinity, sizeFor(mostOf(x))));
  }
  const edges = new Map(all.map((x) => [x, smallest.get(leaderOf(x))]));
  if (film && clock.t !== Infinity) edgesOf.set(film, edges);
  return edges.get(node) ?? sizeFor(node.kids.length);
}
