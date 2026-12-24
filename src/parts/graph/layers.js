// The layers of a graph, and the order inside them.

import { mean } from './spacing.js';

const ROUNDS = 8;

/**
 * Everything the arrangement has to know that is the same in all states.
 * `rank`: the layer of each node; `back`: the edges that close a cycle; `rows`: the ids in each layer, in their order;
 * `via`: for each edge its places in the layers between, whose ids are in `passing`; `next`, `prev`: the neighbours in the layers beside.
 */
export function layersOf(nodes, edges, states, { keepOrder, lanes }) {
  const ids = nodes.map((node) => node.id);
  const info = new Map(nodes.map((node) => [node.id, node]));
  const { rank, back } = rankNodes(ids, edges);
  const net = {
    ids,
    info,
    edges,
    rank,
    back,
    next: new Map(),
    prev: new Map(),
    passing: new Set(),
    via: new Map(),
  };
  for (const edge of edges) if (!back.has(edge)) addEdge(net, edge, states, lanes);
  net.rows = orderedRows(net);
  if (!keepOrder) reduceCrossings(net);
  return net;
}

/** Longest way from a source gives the layer; an edge that closes a cycle is left out of it. */
function rankNodes(ids, edges) {
  const from = Map.groupBy(edges, (edge) => edge.a);
  const hasParent = new Set(edges.filter((edge) => edge.a !== edge.b).map((edge) => edge.b));
  const isOpen = new Map();
  const back = new Set();
  const inOrder = [];
  const visit = (v) => {
    isOpen.set(v, true);
    for (const edge of from.get(v) ?? []) {
      if (isOpen.get(edge.b)) back.add(edge);
      else if (!isOpen.has(edge.b)) visit(edge.b);
    }
    isOpen.set(v, false);
    inOrder.unshift(v);
  };
  for (const v of ids) if (!hasParent.has(v) && !isOpen.has(v)) visit(v);
  for (const v of ids) if (!isOpen.has(v)) visit(v);

  const rank = new Map(ids.map((v) => [v, 0]));
  const forward = (v) => (from.get(v) ?? []).filter((edge) => !back.has(edge));
  for (const v of inOrder)
    for (const edge of forward(v)) rank.set(edge.b, Math.max(rank.get(edge.b), rank.get(v) + 1));
  for (const v of inOrder.toReversed()) {
    // a source stands right before what it leads to
    const targets = hasParent.has(v) ? [] : forward(v).map((edge) => rank.get(edge.b));
    if (targets.length) rank.set(v, Math.min(...targets) - 1);
  }
  return { rank, back };
}

/** An edge over several layers holds a place in each of them, so that it passes nobody's box. */
function addEdge(net, edge, states, lanes) {
  const { ids, rank, passing, via } = net;
  const { a, b, alive } = edge;
  /** Whether some node ever stands in this layer while the edge is there. */
  const isUsed = (r) =>
    !alive || alive.some((k) => ids.some((v) => rank.get(v) === r && states[k].here.has(v)));
  const stops = [];
  if (!lanes)
    for (let r = rank.get(a) + 1; r < rank.get(b) && isUsed(r); r++) {
      const id = `${a}>${b}@${r}`;
      if (!rank.has(id)) {
        rank.set(id, r);
        net.info.set(id, { id, m: [0, 0], c: [4, 4] });
        passing.add(id);
      }
      stops.push(id);
    }
  const chain = [a, ...stops, b];
  for (let i = 1; i < chain.length; i++) join(net, chain[i - 1], chain[i]);
  via.set(edge, stops);
}

function join({ next, prev }, a, b) {
  if (next.get(a)?.includes(b)) return;
  next.set(a, [...(next.get(a) ?? []), b]);
  prev.set(b, [...(prev.get(b) ?? []), a]);
}

/** The ids in each layer, in the order in which one comes to them from the sources. */
function orderedRows({ ids, rank, next, prev }) {
  const rows = Array.from({ length: Math.max(0, ...rank.values()) + 1 }, () => []);
  const met = new Set();
  const walk = (v) => {
    if (met.has(v)) return;
    met.add(v);
    rows[rank.get(v)].push(v);
    for (const w of next.get(v) ?? []) walk(w);
  };
  for (const v of ids) if (!prev.has(v)) walk(v);
  for (const v of ids) walk(v);
  return rows;
}

/** Reorders inside the layers while that takes crossings away; without a gain the author's order stays. */
function reduceCrossings(net) {
  const { next, prev } = net;
  const rows = [...net.rows];
  let best = countCrossings(rows, next);
  for (let round = 0; round < ROUNDS && best; round++) {
    const isDown = round % 2 === 0;
    for (let i = 1; i < rows.length; i++) {
      const r = isDown ? i : rows.length - 1 - i;
      rows[r] = isDown
        ? sortedByNeighbours(rows[r], rows[r - 1], prev)
        : sortedByNeighbours(rows[r], rows[r + 1], next);
    }
    const now = countCrossings(rows, next);
    if (now < best) {
      best = now;
      net.rows = [...rows];
    }
  }
}

function countCrossings(rows, next) {
  let sum = 0;
  for (let r = 0; r + 1 < rows.length; r++) {
    const seat = new Map(rows[r + 1].map((v, i) => [v, i]));
    const lines = rows[r].flatMap((v, i) => (next.get(v) ?? []).map((w) => [i, seat.get(w)]));
    for (let i = 0; i < lines.length; i++)
      for (let j = i + 1; j < lines.length; j++)
        if ((lines[i][0] - lines[j][0]) * (lines[i][1] - lines[j][1]) < 0) sum++;
  }
  return sum;
}

/** A row in the order of the middles of the neighbours that each has in the row beside. */
function sortedByNeighbours(row, beside, neighbours) {
  const seat = new Map(beside.map((v, i) => [v, i]));
  const middleOf = (v, i) => {
    const seats = (neighbours.get(v) ?? []).map((w) => seat.get(w)).filter((x) => x !== undefined);
    return seats.length ? mean(seats) : i;
  };
  return row
    .map((v, i) => ({ v, i, middle: middleOf(v, i) }))
    .sort((a, b) => a.middle - b.middle || a.i - b.i)
    .map(({ v }) => v);
}
