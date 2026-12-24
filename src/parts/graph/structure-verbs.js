// Verbs that change what is in a graph.

import { isOptions, Node, problem, rig } from '../../part/index.js';
import { nothing, quote } from '../../problems.js';
import { clock } from '../../time/index.js';
import { ARRANGE_S, edge, isEdge } from './edge.js';
import { neededNode, nodeOf } from './lookup.js';
import { insideHolder, node } from './node.js';
import { isRowName, rowName } from './row-name.js';

export const structureVerbs = {
  /** This name stands before the row of this node from now on. */
  row(name, key) {
    const { film } = rig;
    const had = this.kids.find((k) => isRowName(k) && k.text === String(name));
    if (key === undefined) {
      problem(
        `${this.title}.row(${quote(name)}) names no node`,
        "write .row('main', 'c09'): the row in which c09 stands",
      );
      return had ?? nothing;
    }
    if (!(key instanceof Node) && !this.keyed.has(String(key))) {
      this.at(key);
      return had ?? nothing;
    }
    if (!had) return this.kid(addRowName(this, name, key));
    const t = film ? Math.max(film.t, this.readyAt) : 0;
    had.hooks.push({ t, key });
    if (film?.onStage(this)) film.note(had, t, film.still ? 0 : ARRANGE_S, 'arrange');
    return had;
  },
  add(x, { from, to, between, label, dashed, straight, copy, ...options } = {}) {
    const had = x instanceof Node ? this.kids.includes(x) && x : nodeOf(this, x);
    if (had) {
      problem(
        `the graph has a node "${had.text}" already`,
        `connect it, use another name, or add a part of your own, which may say the same: .add(box('${had.text}'), { from })`,
      );
      return had;
    }
    const key = x instanceof Node ? freeName(this, x) : String(x);
    if (between) [from, to] = between;
    const listed = (v) => (v === undefined ? [] : [v].flat());
    const isOutside = (k) => k instanceof Node && !nodeOf(this, k);
    const inGraph = (v) => listed(v).filter((k) => !isOutside(k) && neededNode(this, k));
    const ups = inGraph(from);
    const downs = inGraph(to);
    const outside = listed(from ?? undefined).filter(isOutside);
    this.keyed.delete(key);
    const n = nodeFor(this, key, x instanceof Node ? x : node(key, options));
    if (straight) goStraight(this, n);
    const gone = between ? edgeBetween(this, nodeOf(this, ups[0]), nodeOf(this, downs[0])) : null;
    const lines = [
      ...ups.map((a) => addEdge(this, a, n, { label, dashed })),
      ...downs.map((b) => addEdge(this, n, b, { dashed })),
    ];
    this.setKids([...this.kids.filter((k) => k !== gone), ...lines, n], {
      copy,
      from: (k) => (k === n && outside.length ? outside : undefined),
    });
    return n;
  },
  connect(a, b, options) {
    const [x, y] = [neededNode(this, a), neededNode(this, b)];
    if (!x || !y) return nothing;
    const had = edgeBetween(this, x, y);
    if (had) {
      problem(`${x.title} and ${y.title} are connected already`, 'change that line with .at(a, b)');
      return had;
    }
    return this.kid(addEdge(this, a instanceof Node ? a : x, y, options));
  },
  disconnect(a, b) {
    const e = this.at(a, b);
    if (!e.isNothing) this.unkid(e);
    return this;
  },
  remove(key) {
    const n = neededNode(this, key);
    if (n) this.setKids(this.kids.filter((k) => k !== n && !(isEdge(k) && k.ends.includes(n))));
    return n ?? nothing;
  },
  /** `x`: the new node or its name, or the number of the item after which a list is cut. */
  split(key, x) {
    const old = neededNode(this, key);
    if (!old) return nothing;
    const isCut = typeof x === 'number';
    if (isCut && !old.split) {
      problem(
        `${old.title} cannot be cut at ${x}`,
        `name the new node: .split('${old.text}', 'new')`,
      );
      return nothing;
    }
    const part = isCut ? old.split(x) : x;
    if (isCut && part.isNothing) return part;
    const n =
      part instanceof Node
        ? nodeFor(this, part, part, old)
        : nodeFor(this, String(part), { as: undefined }, old);
    const hue = old.tracks.as.target();
    if (!isCut && hue) n.tracks.as.first = hue;
    const ups = this.kids.filter((k) => isEdge(k) && k.ends[1] === old);
    const lines = ups.map((e) => addEdge(this, e.piece ?? e.ends[0], n));
    this.setKids([...this.kids, ...lines, n], {
      from: (k) => (k === n && !isCut ? old : undefined),
      copy: true,
    });
    return n;
  },
  open(key, what) {
    const n = neededNode(this, key);
    if (!n) return nothing;
    if (n.def !== node.def) {
      problem(`${n.title} cannot be opened`, 'only a node given by its name opens');
      return what;
    }
    if (what) {
      const holder = insideHolder();
      holder.setKids([what]);
      n.setKids([holder]);
    }
    const inside = what || n.kids[0]?.kids[0];
    if (!inside) {
      problem(`there is nothing inside ${n.title}`, `write .open('${n.text}', graph({ ... }))`);
      return nothing;
    }
    turnBranch(this, n, 1);
    return inside;
  },
  close(key) {
    const n = neededNode(this, key);
    if (n && !n.kids.length) {
      problem(
        `there is nothing inside ${n.title}`,
        `write .open('${n.text}', graph({ ... })) first`,
      );
      return this;
    }
    return n ? turnBranch(this, n, 0) : this;
  },
};

/** The name of a ready part: what it says, and with a number behind it when another one says the same. */
function freeName(graph, x) {
  const said = x.text || `node ${graph.keyed.size + 1}`;
  let name = said;
  for (let i = 2; nodeOf(graph, name); i++) name = `${said} ${i}`;
  return name;
}

/** Of all that hangs on the same node this one goes on in its line. */
function goStraight(graph, n) {
  if (graph.now.align !== 'start')
    problem(
      `straight: true says nothing in ${graph.title}`,
      "a line of its own for every branch comes with graph(..., { align: 'start' })",
    );
  graph.straight.add(n);
}

/** Right behind `after`, before what came next so far; or behind all. */
function placeInOrder(order, after) {
  const all = [...order.values()];
  const at = after ? order.get(after) : Math.max(0, ...all);
  const next = Math.min(...all.filter((place) => place > at));
  return Number.isFinite(next) ? (at + next) / 2 : at + 1;
}

/** The node of this name, made when there is none yet: from `x`, or as the author gave it in `nodes`. In the order it comes right behind `after`, or last. */
export function nodeFor(graph, key, x, after) {
  if (key instanceof Node) {
    x = key;
    key = key.text || `node ${graph.keyed.size + 1}`;
  }
  key = String(key);
  const had = graph.keyed.get(key);
  if (had && (had === x || !x)) return had;
  x ??= graph.given?.[key];
  const n = x instanceof Node ? x : node(key, isOptions(x) ? x : {});
  graph.keyed.set(key, n);
  graph.order.set(n, placeInOrder(graph.order, after));
  return n;
}

export function addEdge(graph, from, to, { label, dashed, as } = {}) {
  const all = new Set(graph.keyed.values());
  const [a, b] = [from, to].map((x) => (all.has(x) ? x : (nodeOf(graph, x) ?? x)));
  const piece = from instanceof Node && from !== a ? from : null;
  const e = edge({ label, dashed, as });
  e.graph = graph;
  e.hooks = [{ t: -Infinity, ends: [a, b], piece }];
  const hookNow = () => e.hooks.findLast((hook) => hook.t <= clock.t + 1e-6);
  Object.defineProperty(e, 'ends', { get: () => hookNow().ends });
  Object.defineProperty(e, 'piece', { get: () => hookNow().piece });
  return e;
}

export function addRowName(graph, name, key) {
  const l = rowName(name);
  l.graph = graph;
  l.hooks = [{ t: -Infinity, key }];
  return l;
}

export function edgeBetween(graph, a, b) {
  return graph.kids.find((k) => isEdge(k) && k.ends[0] === a && k.ends[1] === b);
}

function turnBranch(graph, n, open) {
  const { film } = rig;
  n.setOwn({ open });
  n.kids[0]?.setOwn({ open });
  const t = film ? Math.max(film.t, n.readyAt) : 0;
  graph.touched.push(t);
  if (film?.onStage(graph) && !film.still) film.occupy(t + ARRANGE_S, `the opening of ${n.title}`);
  return graph;
}
