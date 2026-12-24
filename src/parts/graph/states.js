// The states a graph goes through in one picture: who is there, how large, and what each line needs.

import { natural } from '../../layout/index.js';
import { setClock } from '../../time/index.js';
import { isEdge } from './edge.js';
import { node, nodesOf } from './node.js';

/** What comes this shortly after is given its place at once. */
const SOON_S = 5;
/** How far a line to itself stands out, and the words on it. */
const LOOP_PX = 84;
const LOOP_WORDS_PX = { right: 56, down: 110 };

/**
 * Between two times. A state has the ids of its nodes, `id`, as a node that moves counts as another one; its `size` by id, its `rect` by node, its `edges`, who is `here` so far and who comes `soon`,
 * the px that what is sent `needs` on a line, and which nodes are `opened`. `nodes` and `edges`: all there ever are.
 */
export function statesBetween(g, pen, from, to) {
  const isDown = g.now.direction === 'down';
  const times = [from, ...new Set(g.touched.filter((t) => t > from && t < to))].sort(
    (a, b) => a - b,
  );
  const all = { g, pen, isDown, nodes: new Map(), edges: new Map(), here: new Set() };
  const loops = loopRooms(g, isDown);
  const states = times.map((t, k) => {
    const until = times[k + 1] ?? to;
    const members = g.members.target(t);
    const nodes = nodesOf(members);
    const sizes = sizesInState(all, nodes, t, until, loops);
    return {
      t,
      until,
      ...sizes,
      here: new Set(all.here),
      edges: edgesInState(all, members.filter(isEdge), sizes.id, t, k),
      opened: nodes
        .filter((n) => n.def === node.def && n.tracks.open.target(t) > 0.5)
        .map((n) => n.id)
        .join(),
    };
  });
  for (const state of states) {
    const soon = states.filter((other) => other.t > state.t && other.t - state.t < SOON_S);
    state.soon = new Set(soon.flatMap((other) => [...other.here]));
    state.needs = roomForCargo(state, states, isDown);
    for (const [id, room] of all.nodes) if (!state.size.has(id)) state.size.set(id, room);
  }
  return {
    states,
    nodes: [...all.nodes.values()].sort((a, b) => g.order.get(a.node) - g.order.get(b.node)),
    edges: [...all.edges.values()].sort((a, b) => a.order - b.order),
  };
}

/** Nodes with a line to themselves, and how far that stands out. */
const loopRooms = (g, isDown) =>
  new Map(
    [...g.ever]
      .filter((e) => isEdge(e) && e.ends[0] === e.ends[1])
      .map(({ ends, tracks: { label } }) => {
        const hasWords = label.first || label.keys.length;
        return [ends[0], LOOP_PX + (hasWords ? LOOP_WORDS_PX[isDown ? 'down' : 'right'] : 0)];
      }),
  );

/** The room of the nodes round their middles, along the graph (`m`) and across it (`c`). */
function sizesInState(all, nodes, t, until, loops) {
  const { g, pen, isDown } = all;
  const id = new Map();
  const size = new Map();
  const rect = new Map();
  for (const n of nodes) {
    const move = g.moves.findLast((m) => m.t <= t + 1e-6 && m.nodes.has(n));
    const name = `${n.id}.${move?.tag ?? ''}`;
    const { pad } = natural(n, t);
    const { w, h } = sizeDuring(n, pen, t, until);
    const x = [pad.left + w / 2, w / 2 + pad.right];
    const y = [pad.top + h / 2, h / 2 + pad.bottom];
    const [m, [before, after]] = isDown ? [y, x] : [x, y];
    const room = { id: name, m, c: [before + (loops.get(n) ?? 0), after] };
    id.set(n, name);
    size.set(name, room);
    rect.set(n, { w, h, pad });
    all.here.add(name);
    const known = all.nodes.get(name) ?? { ...room, node: n, straight: g.straight.has(n) };
    const larger = (axis) => known[axis].map((v, i) => Math.max(v, room[axis][i]));
    all.nodes.set(name, { ...known, m: larger('m'), c: larger('c') });
  }
  return { id, size, rect };
}

/** The room of a node between two moments: the most it takes there. */
function sizeDuring(n, pen, from, to) {
  let w = 0;
  let h = 0;
  for (const t of [from, ...n.touched.filter((x) => x > from && x < to)]) {
    const size = sizeAt(n, pen, t);
    w = Math.max(w, size.w);
    h = Math.max(h, size.h);
  }
  return { w, h };
}

function sizeAt(n, pen, t) {
  if (n.def.layout || !n.def.size) {
    const { w, h, pad } = natural(n, t);
    return { w: w - pad.left - pad.right, h: h - pad.top - pad.bottom };
  }
  const kids = nodesOf(n.members.target(t)).map((kid) => natural(kid, t));
  setClock(t, true);
  const s = n.read();
  s.kids = kids;
  return n.def.size.call(n, pen, s);
}

/** The edges whose two ends are there: { e, ends, piece, line }. `line` is one for all edges that ever join these two. */
function edgesInState({ g, pen, isDown, edges: lines }, edges, id, t, k) {
  const hung = edges
    .map((e) => ({ e, ...(e.hooks.findLast((hook) => hook.t <= t + 1e-6) ?? e.hooks[0]) }))
    .filter(({ ends }) => ends.every((n) => id.has(n)));
  return hung.map(({ e, ends, piece }) => {
    const [a, b] = ends.map((n) => id.get(n));
    const key = `${a}>${b}`;
    if (!lines.has(key))
      lines.set(key, { key, a, b, words: 0, alive: [], order: g.order.get(ends[1]) });
    const line = lines.get(key);
    line.alive.push(k);
    const label = e.tracks.label.target(t);
    if (label) line.words = Math.max(line.words, isDown ? 150 : widthOfWords(pen, label) + 80);
    return { e, ends, piece, line };
  });
}

const widthOfWords = (pen, label) => pen.measure(String(label), { size: 's', weight: 600 });

/** A gap is wide enough for what travels through it while the same nodes are open: Map(key of a line -> px). */
function roomForCargo(state, states, isDown) {
  const alike = states.filter((other) => other.opened === state.opened);
  const isSentThen = ({ t }) => alike.some((other) => t >= other.t - 1e-6 && t < other.until);
  return new Map(
    state.edges.map(({ e, line }) => {
      const sent = (e.sent ?? []).filter(isSentThen);
      return [line.key, Math.max(0, ...sent.map((m) => (isDown ? m.h + 70 : m.w + 50)))];
    }),
  );
}
