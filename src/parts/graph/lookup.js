// How a graph finds a node, and the name before a row.
import { Node } from '../../part/index.js';

/** The node of this name; a piece stands for the node it is in. */
export function nodeOf(graph, key) {
  if (!(key instanceof Node)) {
    const named = graph.keyed.get(String(key));
    return named && graph.kids.includes(named) ? named : null;
  }
  let n = key;
  while (n && !graph.kids.includes(n)) n = n.home?.parent ?? n.maker;
  return n ?? null;
}

/** The node of this name, or an error in the author's words. */
export function neededNode(graph, key) {
  const n = nodeOf(graph, key);
  if (!n) graph.at(key);
  return n;
}

export function rowNamed(graph, key) {
  return key instanceof Node ? key : graph.keyed.get(String(key));
}
