// A graph to test with, and what its nodes must never do.
import { near, ok } from './assert.js';
import { pairsOf } from './pairs.js';
import { overlapPx } from './places.js';
import { placeAt } from './probe.js';

/** One way in, three beside each other, one way out. */
export const BALANCER = {
  browser: 'balancer',
  balancer: ['a', 'b', 'c'],
  a: 'db',
  b: 'db',
  c: 'db',
};

export const linesOf = (net) => net.kids.filter((kid) => kid.ends);
export const nodesOf = (net) => net.kids.filter((kid) => !kid.ends);

/** The keys of all its nodes, in the order in which they came. */
export const keysOf = (net) => net.def.keys.call(net);

/** The points of a line of a graph, in px of the frame. */
export const graphWayAt = (film, net, line, t) => {
  const { x, y, k } = placeAt(film, net, t);
  film.frame(t);
  return line.way.map(([toRight, down]) => [x + toRight * k, y + down * k]);
};

/** No two of them lie on each other. */
export function expectApart(film, nodes, t) {
  for (const [one, other] of pairsOf(nodes))
    ok(
      overlapPx(placeAt(film, one, t), placeAt(film, other, t)) <= 1,
      `${one.title} lies on ${other.title}`,
    );
}

/** At the second moment they all stand where they stood at the first. */
export function expectSamePlaces(film, nodes, first, second, what) {
  for (const node of nodes) {
    const [before, after] = [first, second].map((t) => placeAt(film, node, t));
    near(before.x, after.x, 0.6, `${what} ${node.title} x`);
    near(before.y, after.y, 0.6, `${what} ${node.title} y`);
  }
}
