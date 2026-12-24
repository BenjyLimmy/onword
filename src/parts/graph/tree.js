// The part tree: a graph that is given as a root and its children.

import { isEdge } from './edge.js';
import { graph } from './graph.js';
import { addEdge, nodeFor } from './structure-verbs.js';

/** tree('50', ['30', tree('70', ['60', '80'])]) */
export const tree = Object.assign(
  (root, children = [], options = {}) => {
    if (!Array.isArray(children)) {
      options = children;
      children = [];
    }
    const whole = graph({}, { direction: 'down', ...options });
    whole.isTree = true;
    whole.top = nodeFor(whole, root);
    const lines = children
      .filter((child) => !child?.isNothing)
      .flatMap((child) => hang(whole, child));
    whole.members.first = [...lines, ...whole.keyed.values()];
    for (const kid of whole.members.first) {
      whole.ever.add(kid);
      if (isEdge(kid)) kid.maker = whole;
    }
    return whole;
  },
  {
    def: {
      ...graph.def,
      name: 'tree',
      doc: `tree(root, [children], { direction: 'down'|'right' }): a child is a name, a part or another tree, and the children stay in this order. It can do all that a graph can.
.split(page, 2) on a node that is a list cuts it after its second item; the rest becomes the next node, under the same parent.`,
      example: `const root = list(['fay', 'mia'], { across: true });
const pages = [['ada', 'ben'], ['fay', 'gus', 'ivy', 'kim'], ['mia', 'pia']].map((names) => list(names, { across: true }));
const index = tree(root, pages);
show(index);
say\`Hal \${() => index.send('hal', [root, pages[1]], { as: 'search' })}belongs on the second page.\`;
say\`But that one is full, so it \${() => index.split(pages[1], 2)}splits in two.\`;
say\`The page above \${() => root.insert(2, 'ivy')}gets a signpost for the new one.\`;`,
      colours: { search: 'yellow' },
    },
  },
);

/** Hangs a child under the root and returns the lines this takes. The nodes of a tree that is a child are taken over. */
function hang(whole, child) {
  const isTree = child?.def === graph.def && child.top;
  if (!isTree) return [addEdge(whole, whole.top, nodeFor(whole, child))];
  child.told = true;
  for (const [key, node] of child.keyed) {
    if (node.maker === child) node.maker = whole;
    nodeFor(whole, key, node);
  }
  const lines = child.kids.filter(isEdge);
  for (const line of lines) {
    line.graph = whole;
    line.maker = whole;
  }
  return [addEdge(whole, whole.top, child.top), ...lines];
}
