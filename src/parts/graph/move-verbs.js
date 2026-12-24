// Verbs that hang nodes elsewhere, and what going back needs of a graph.

import { isOptions, LAST, Node, problem, rig } from '../../part/index.js';
import { ARRANGE_S, isEdge } from './edge.js';
import { neededNode, nodeOf } from './lookup.js';
import { node } from './node.js';
import { isRowName } from './row-name.js';
import { addEdge, nodeFor } from './structure-verbs.js';

/** Seconds in which moved nodes run along the lane, before they rise. */
const RUN_S = 0.55;

export const moveVerbs = {
  /** Hangs a node, with everything that follows it, on another one: a rebase. */
  move(key, { from, leave, names = [], as } = {}) {
    const n = neededNode(this, key);
    const up = neededNode(this, from);
    if (!n || !up) return this;
    const { film } = rig;
    const t = film ? Math.max(film.t, this.readyAt) : 0;
    const edges = this.kids.filter(isEdge);
    const moved = withFollowers(n, edges);
    if (moved.has(up)) {
      problem(
        `${up.title} follows ${n.title}, so ${n.title} cannot hang on it`,
        'move the other one',
      );
      return this;
    }
    if (leave) return replayMoves(this, [...moved], up, names, as);
    if (as) for (const m of moved) m.as(as);
    const [e, ...rest] = edges.filter((k) => k.ends[1] === n);
    const move = { t, nodes: moved, tag: `${n.id}<${up.id}` };
    if (e) e.hooks.push({ t, ends: [up, n], piece: null });
    this.moves.push(move);
    this.setKids(
      e ? this.kids.filter((k) => !rest.includes(k)) : [addEdge(this, up, n), ...this.kids],
    );
    if (film?.onStage(this) && !film.still) {
      // first along, below the line it joins, then up into it
      move.until = t + RUN_S;
      this.touched.push(t + RUN_S);
      film.note(this, t, RUN_S + ARRANGE_S, 'arrange');
    }
    return this;
  },
  reset() {
    const { film } = rig;
    const t = film ? Math.max(film.t, this.readyAt) : 0;
    const back = new Set();
    for (const e of this.members.target(this.shown).filter(isEdge)) {
      const { ends, piece } = e.hooks.findLast((hook) => hook.t <= this.shown);
      if (ends[0] === e.ends[0]) continue;
      e.hooks.push({ t, ends, piece });
      for (const { nodes } of this.moves) for (const n of nodes) back.add(n);
    }
    if (back.size) this.moves.push({ t, nodes: back, tag: '' });
    return Node.prototype.reset.call(this);
  },
  renew() {
    Node.prototype.renew.call(this);
    this.first ??= { keyed: new Map(this.keyed), order: new Map(this.order) };
    this.keyed = new Map(this.first.keyed);
    this.order = new Map(this.first.order);
    this.moves = [];
    this.plan = null;
    for (const kid of this.members.first) {
      if (isEdge(kid) || isRowName(kid)) kid.hooks.length = 1;
      if (isEdge(kid)) {
        kid.carries = null;
        kid.sent = null;
      }
    }
  },
};

/** A node and all that hangs on it. */
function withFollowers(n, edges) {
  const all = new Set([n]);
  for (const m of all) for (const e of edges) if (e.ends[0] === m) all.add(e.ends[1]);
  return all;
}

function makeCopy(graph, n, name, as) {
  let key = name ?? `${n.text}'`;
  while (nodeOf(graph, key)) key += "'";
  const icon = n.tracks.icon?.target();
  const hue = n.tracks.as.target();
  const copy = nodeFor(graph, key, node(String(key), { icon }));
  if (as) copy.as(as);
  else if (hue) copy.change('as', hue, { known: true });
  return copy;
}

/** The same nodes once more behind another one; the old ones stay and are out. */
function replayMoves(graph, old, up, names, as) {
  const { film } = rig;
  const [first] = old;
  const inside = graph.kids.filter((k) => isEdge(k) && old.includes(k.ends[1]));
  const copies = new Map();
  old.forEach((n, i) => {
    const name = isOptions(names) ? names[n.text] : names[i];
    copies.set(n, makeCopy(graph, n, name, as));
  });
  const fadeOld = () => {
    for (const x of [...inside, ...old]) x.out();
  };
  // once the copies have left them
  if (film?.onStage(graph) && !film.still) film.later(LAST.move, fadeOld);
  else fadeOld();
  return graph.wave([...old], (n) => {
    const copy = copies.get(n);
    const above = inside.filter((e) => e.ends[1] === n && old.includes(e.ends[0]));
    const lines =
      n === first || !above.length
        ? [addEdge(graph, up, copy)]
        : above.map((e) => addEdge(graph, copies.get(e.ends[0]), copy));
    graph.setKids([...graph.kids, ...lines, copy], {
      from: (k) => (k === copy ? n : undefined),
      copy: true,
    });
  });
}
