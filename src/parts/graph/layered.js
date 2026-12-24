// Places for the nodes of a graph, in layers along its direction. Pure: the same graph gives the same places.
// It is asked once for a whole picture, with every state the graph goes through in it, and answers so that
// from one state to the next a node only moves when something is put between it and its neighbours:
// - layers and the order in them are found once, for everything that is ever there in the picture;
// - what leaves keeps its place empty, what comes later at the outside moves nobody;
// - what is put between others opens a gap there, and the least number of nodes moves for it.
//
// `m` is measured along the direction, `c` across it.

import { placeAcross, placeInLanes } from './across-layers.js';
import { layersOf } from './layers.js';
import { commonShift } from './spacing.js';

/**
 * @param nodes  [{ id, m: [before, after], c: [before, after] }] room round the middle of each, in the author's order
 * @param edges  [{ a, b, words, alive }] every edge there ever is; words: room its label needs along the direction; alive: the states it is in
 * @param states [{ here: Set of ids, soon?: Set of ids that come shortly, size?: Map(id -> { m, c }), needs?: Map(edge.key -> px) }] in order of time; `here` never loses an id
 * @param options { gapM, gapC, keepOrder, lanes }
 * @returns { rank, back, places: [Map(id -> [m, c])], bounds: [[from, to] per layer], via: Map(edge -> [id of its place in a layer between]) }
 */
export function layered(nodes, edges, states, { gapM, gapC, keepOrder = false, lanes = false }) {
  const net = Object.assign(layersOf(nodes, edges, states, { keepOrder, lanes }), { gapM, gapC });
  const inLanes = lanes ? placeInLanes(net) : null;
  const places = [];
  const bounds = [];
  let before = null;
  for (const state of states) {
    const rows = rowsInState(net, state);
    const size = (v) => state.size?.get(v) ?? net.info.get(v);
    const across = inLanes ?? placeAcross(net, rows, size, before?.places);
    const along = placeAlong(net, rows, size, state.needs, before?.middles);
    const now = new Map();
    for (const v of rows.flat())
      if (across.has(v)) now.set(v, [along.middles[net.rank.get(v)], across.get(v)]);
    places.push(now);
    bounds.push(along.bounds);
    before = { places: now, middles: along.middles };
  }
  return { rank: net.rank, back: net.back, via: net.via, places, bounds };
}

/** The rows with what has a place in this state: what is there, what passes, and what comes shortly, unless its place would be a hole until then. */
function rowsInState({ rows, passing }, { here, soon }) {
  const isHere = (v) => here.has(v);
  const isFull = rows.map((row) => row.some(isHere));
  return rows.map((row, r) => {
    const isLayerBetween =
      !isFull[r] && isFull.slice(0, r).includes(true) && isFull.slice(r + 1).includes(true);
    const isComing = (v, i) =>
      soon?.has(v) &&
      !isLayerBetween &&
      !(row.slice(0, i).some(isHere) && row.slice(i + 1).some(isHere));
    return row.filter((v, i) => isHere(v) || passing.has(v) || isComing(v, i));
  });
}

/** The layers one behind the other: { middles, bounds: [from, to] or null where nothing stands }. As many as can stay where they were. */
function placeAlong({ edges, rank, back, passing, gapM }, rows, size, needs, was) {
  const middles = [];
  const bounds = [];
  let edge = null;
  rows.forEach((row, r) => {
    const rooms = row.filter((v) => !passing.has(v)).map((v) => size(v).m);
    if (!rooms.length) {
      middles.push(null);
      bounds.push(null);
      return;
    }
    const before = Math.max(...rooms.map((m) => m[0]));
    const after = Math.max(...rooms.map((m) => m[1]));
    const words = edges
      .filter((e) => !back.has(e) && rank.get(e.b) === r)
      .map((e) => Math.max(e.words ?? 0, needs?.get(e.key) ?? 0));
    const start = edge === null ? 0 : edge + Math.max(gapM, 0, ...words);
    const middle = start + before;
    middles.push(middle);
    bounds.push([middle - before, middle + after]);
    edge = middle + after;
  });
  const shift = commonShift(
    middles.map((m, r) => (m !== null && was?.[r] != null ? was[r] - m : null)),
  );
  middles.forEach((m, r) => {
    if (m === null) middles[r] = middleBetween(middles, r);
  });
  return {
    middles: middles.map((m) => (m ?? 0) + shift),
    bounds: bounds.map((ends) => ends && [ends[0] + shift, ends[1] + shift]),
  };
}

function middleBetween(middles, r) {
  const before = middles.slice(0, r).findLast((m) => m !== null);
  const after = middles.slice(r + 1).find((m) => m !== null);
  if (before === undefined) return after;
  return after === undefined ? before : (before + after) / 2;
}
