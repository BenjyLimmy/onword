// The part graph: things and the lines between them, which places itself.

import { isOptions, part, problem } from '../../part/index.js';
import { quote } from '../../problems.js';
import { placeNodes } from './arrange.js';
import { nodeOf } from './lookup.js';
import { moveVerbs } from './move-verbs.js';
import { nodesOf } from './node.js';
import { planPicture } from './plan.js';
import { sendVerbs } from './send-verbs.js';
import { addEdge, addRowName, edgeBetween, nodeFor, structureVerbs } from './structure-verbs.js';

export const graph = part('graph', {
  doc: `graph({ a: ['b', 'c'], b: { d: 'words on the line' } }, { direction: 'right'|'down'|'round', align: 'start', arrows: 'back', rows: { main: 'b' }, nodes: { a: box('a') or { icon, as } } }) places itself, with room from the start for what comes later; align: 'start' keeps a branch in its own lane (a git history): the first child goes straight on, or the one added with straight: true; arrows: 'back' turns the arrows round (a commit to its parent), arrows: false draws plain lines; rows writes a name before the row of a node, and .row('main', 'd') moves it to another one.
.at('b') is a node, by the words it came with, .at('a', 'b') the line between two: .as() .set({ label }) .mark(), and .send(x) .reply(x) .cut() .mend() .from(piece) on a line.
.add('e', { from: 'b', to: 'd', as, icon, label }) or .add('e', { between: ['a', 'b'] }); from may be a piece of a node, list.at(2), and the line then starts there .connect(a, b, { label, dashed, as }) .disconnect(a, b) .remove('e') .split('b', 'b2') a node beside the old one, with the same lines into it.
.move('d', { from: 'c' }) hangs a node, and all that follows it, on another one; with leave: true the old ones stay, pale, and copies go there (a rebase): d', or names: ['x', 'y'], in the colour as. .walk(['a', 'b'], each?, { as }) leaves a trail.
.send(x, ['a', 'b', 'd'], { as, locked, refused, lost }) goes from node to node, [[...], [...]] on several ways at once; .open('b', graph({...})) shows what is inside a node, .close('b').`,
  example: `const site = graph({ browser: 'balancer', balancer: ['web 1', 'web 2'], 'web 1': 'database', 'web 2': 'database' });
show(site);
say\`A page \${() => site.send('GET /', ['browser', 'balancer', 'web 1', 'database'], { as: 'request' })}goes through one of two servers.\`;
say\`Then \${() => { site.at('web 1').as('dead'); site.at('balancer', 'web 1').cut(); }}one of them dies.\`;
say\`The balancer \${() => site.send('GET /', ['browser', 'balancer', 'web 2', 'database'], { as: 'request' })}sends every page to the other.\`;
say\`And a new one \${() => site.add('web 3', { from: 'balancer', to: 'database' })}takes its place.\`;`,
  colours: { request: 'blue', dead: 'red' },
  args: ['spec'],
  sizes: false,
  sizesWhy: 'it takes the room its nodes need; leave size out',
  atStart: ['rows', 'nodes'],
  untilShown: ['direction', 'align'],
  props: {
    direction: ['fixed', 'right'],
    align: ['fixed', 'center'],
    arrows: ['fixed', 'forward'],
    rows: 'fixed',
    nodes: 'fixed',
  },
  options: {
    add: ['from', 'to', 'between', 'label', 'dashed', 'as', 'state', 'icon', 'copy', 'straight'],
    connect: ['label', 'dashed', 'as'],
    move: ['from', 'leave', 'names', 'as'],
    walk: ['as'],
    send: ['as', 'locked', 'refused', 'lost'],
  },
  inner: ['line', 'route'],
  make({ spec, nodes = {}, direction = 'right', rows = {}, arrows = 'forward' }) {
    this.keyed = new Map();
    this.order = new Map();
    this.moves = [];
    this.straight = new Set();
    this.given = nodes;
    checkChoices(direction, arrows);
    if (!isOptions(spec)) {
      problem('graph() needs an object of names', "write graph({ a: ['b', 'c'], b: ['d'] })");
      this.setKids([]);
      return;
    }
    const lines = joinNames(this, spec);
    for (const key of Object.keys(nodes))
      if (!this.keyed.has(key))
        problem(
          `nodes names "${key}", which is not in the graph`,
          `the graph has ${[...this.keyed.keys()].join(', ')}`,
        );
    const names = Object.entries(rows).map(([name, key]) => addRowName(this, name, key));
    this.setKids([...lines, ...this.keyed.values(), ...names]);
  },
  size(pen, s) {
    const [min, [w, h], max] = planPicture(this, pen, s.t).size.map((size) => [...size]);
    return { w, h, min, max, ratio: undefined };
  },
  arrange(pen, s) {
    return placeNodes(this, pen, s);
  },
  find(a, b) {
    if (b !== undefined) {
      const [x, y] = [nodeOf(this, a), nodeOf(this, b)];
      return x && y ? (edgeBetween(this, x, y) ?? edgeBetween(this, y, x)) : null;
    }
    const isPlace = typeof a === 'number' && !this.keyed.has(String(a));
    return isPlace ? nodesOf(this.kids)[a - 1] : nodeOf(this, a);
  },
  keys() {
    return [...this.keyed].filter(([, n]) => this.kids.includes(n)).map(([key]) => key);
  },
  verbs: {
    ...structureVerbs,
    ...moveVerbs,
    ...sendVerbs,
  },
});

function checkChoices(direction, arrows) {
  if (!['right', 'down', 'round'].includes(direction))
    problem(`direction is "${direction}"`, "use 'right', 'down' or 'round'");
  if (!['forward', 'back', false].includes(arrows))
    problem(
      `arrows is ${quote(arrows)}`,
      "use 'back' for arrows from the second node to the first, false for lines without a head, or leave it out",
    );
}

/** Makes the nodes of { a: ['b'], b: { c: 'words' } }, what is named first first, and then the lines between them, which are returned. */
function joinNames(node, spec) {
  const joined = [];
  for (const [key, targets] of Object.entries(spec)) {
    nodeFor(node, key);
    const list = isOptions(targets)
      ? Object.entries(targets)
      : [targets ?? []].flat().map((name) => [name]);
    for (const [to, label] of list) {
      nodeFor(node, to);
      joined.push([key, to, label]);
    }
  }
  return joined.map(([from, to, label]) =>
    addEdge(
      node,
      nodeFor(node, from),
      nodeFor(node, to),
      typeof label === 'string' ? { label } : {},
    ),
  );
}
