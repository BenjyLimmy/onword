// Places across the direction of a graph, inside its layers.

import { commonShift, mean, nearestInOrder } from './spacing.js';

/** So far apart at most a line that passes and its neighbour are. */
const SLIM_GAP_PX = 30;
/** What stays must not move for what is new. */
const FIXED = 1e7;

/** Map(id -> c). `rows`: what is there now; `was`: the places of the state before, if there is one. */
export function placeAcross(net, rows, size, was) {
  if (was && hasRoomForNew(net, rows, size, was)) return placeBeside(net, rows, size, was);
  const places = isForest(net, rows) ? placeTree(net, rows, size) : placeEvenly(net, rows, size);
  if (!was) return places;
  const shift = commonShift(
    [...places].map(([v, c]) => (was.has(v) && !net.passing.has(v) ? was.get(v)[1] - c : null)),
  );
  return new Map([...places].map(([v, c]) => [v, c + shift]));
}

/** From the middle of one to the middle of the next. */
function distance({ passing, gapC }, size, a, b) {
  const isSlim = passing.has(a) || passing.has(b);
  return size(a).c[1] + size(b).c[0] + (isSlim ? Math.min(gapC, SLIM_GAP_PX) : gapC);
}

const distancesIn = (net, size, row) => row.slice(1).map((v, i) => distance(net, size, row[i], v));

/** Whether the new ones fit between the old, so that nobody has to move. */
function hasRoomForNew(net, rows, size, was) {
  return rows.every((row) => {
    let last = null;
    let needed = 0;
    return row.every((v, i) => {
      if (i) needed += distance(net, size, row[i - 1], v);
      if (!was.has(v)) return true;
      const fits = last === null || was.get(v)[1] - was.get(last)[1] >= needed - 0.01;
      last = v;
      needed = 0;
      return fits;
    });
  });
}

/** The old stay, each new one goes as near to what it hangs on as they let it. */
function placeBeside(net, rows, size, was) {
  const places = new Map([...was].map(([v, [, c]]) => [v, c]));
  const wishOf = (v) => {
    if (was.has(v)) return was.get(v)[1];
    const near = [...(net.prev.get(v) ?? []), ...(net.next.get(v) ?? [])]
      .filter((w) => places.has(w))
      .map((w) => places.get(w));
    return near.length ? mean(near) : 0;
  };
  for (const row of rows) {
    if (row.every((v) => places.has(v))) continue;
    const weights = row.map((v) => (was.has(v) ? FIXED : 1));
    const nearest = nearestInOrder(row.map(wishOf), weights, distancesIn(net, size, row));
    row.forEach((v, i) => {
      places.set(v, was.has(v) ? was.get(v)[1] : nearest[i]);
    });
  }
  return places;
}

/** Whether nothing that is there hangs on two others. */
function isForest({ prev }, rows) {
  const here = new Set(rows.flat());
  return [...here].every((v) => (prev.get(v) ?? []).filter((w) => here.has(w)).length <= 1);
}

/** A tree: every node over the middle of its children, branches as close as they go. */
function placeTree(net, rows, size) {
  const { ids, rank, next, prev, gapC } = net;
  const here = new Set(rows.flat());
  const seat = new Map(net.rows.flatMap((row) => row.map((v, i) => [v, i])));
  const build = (v) => {
    const kids = (next.get(v) ?? [])
      .filter((w) => here.has(w))
      .sort((a, b) => seat.get(a) - seat.get(b));
    const branch = besideEachOther(kids.map(build), gapC);
    const [first, last] = [kids[0], kids.at(-1)].map((w) => branch.at.get(w));
    const c = kids.length ? (first + last) / 2 : 0;
    const [before, after] = size(v).c;
    branch.at.set(v, c);
    branch.lo[rank.get(v)] = c - before;
    branch.hi[rank.get(v)] = c + after;
    return branch;
  };
  const roots = [...here]
    .filter((v) => !(prev.get(v) ?? []).some((w) => here.has(w)))
    .sort((a, b) => ids.indexOf(a) - ids.indexOf(b));
  return besideEachOther(roots.map(build), gapC).at;
}

/** Puts branches as close to each other as they go: { at: Map(id -> c), lo, hi: how far it reaches in each layer }. */
function besideEachOther(branches, gap) {
  const apart = (a, b) => {
    let most = -Infinity;
    for (const r in a.hi) if (b.lo[r] !== undefined) most = Math.max(most, a.hi[r] - b.lo[r] + gap);
    return most;
  };
  const n = branches.length;
  const first = Array(n).fill(0);
  for (let i = 1; i < n; i++) {
    const least = branches.slice(0, i).map((a, j) => first[j] + apart(a, branches[i]));
    const c = Math.max(...least);
    first[i] = Number.isFinite(c) ? c : first[i - 1];
  }
  const last = [...first];
  for (let i = n - 2; i >= 0; i--) {
    const most = branches.slice(i + 1).map((b, j) => last[i + 1 + j] - apart(branches[i], b));
    const c = Math.min(...most);
    last[i] = Number.isFinite(c) ? c : last[i + 1];
  }
  const all = { at: new Map(), lo: {}, hi: {} };
  branches.forEach((branch, i) => {
    const shift = (first[i] + last[i]) / 2; // as far from the one side as from the other
    for (const [v, c] of branch.at) all.at.set(v, c + shift);
    for (const r in branch.lo) {
      all.lo[r] = Math.min(all.lo[r] ?? Infinity, branch.lo[r] + shift);
      all.hi[r] = Math.max(all.hi[r] ?? -Infinity, branch.hi[r] + shift);
    }
  });
  return all;
}

/** Any other graph: every node in the middle of its neighbours, as far as the order lets it. */
function placeEvenly(net, rows, size) {
  const { next, prev, passing } = net;
  const here = new Set(rows.flat());
  const places = new Map();
  const distances = rows.map((row) => distancesIn(net, size, row));
  rows.forEach((row, r) => {
    let c = -distances[r].reduce((a, b) => a + b, 0) / 2;
    row.forEach((v, i) => {
      if (i) c += distances[r][i - 1];
      places.set(v, c);
    });
  });
  const weights = rows.map((row) => row.map((v) => (passing.has(v) ? 3 : 1)));
  /** Brings a row to the middles of its neighbours in these directions. */
  const bringRow = (r, ...directions) => {
    const wishOf = (v) => {
      const middles = directions
        .map((neighbours) => (neighbours.get(v) ?? []).filter((w) => here.has(w)))
        .filter((near) => near.length)
        .map((near) => mean(near.map((w) => places.get(w))));
      return middles.length ? mean(middles) : places.get(v);
    };
    const nearest = nearestInOrder(rows[r].map(wishOf), weights[r], distances[r]);
    rows[r].forEach((v, i) => {
      places.set(v, nearest[i]);
    });
  };
  for (let round = 0; round < 24; round++) {
    for (let r = 0; r < rows.length; r++) bringRow(r, prev);
    for (let r = rows.length - 1; r >= 0; r--) bringRow(r, next);
  }
  for (let round = 0; round < 6; round++)
    for (let r = 0; r < rows.length; r++) bringRow(r, prev, next);
  return places;
}

/** The first child, or the one that is to go `straight`, goes on in the line of its parent, every other branch gets the nearest free line. The same for all states. */
export function placeInLanes({ ids, info, rank, rows, next, prev, gapC }) {
  const laneOf = new Map();
  const taken = [];
  const goesOn = (parent) =>
    next.get(parent).find((v) => info.get(v)?.straight) ?? next.get(parent)[0];
  const isFree = (lane, from, to) => {
    for (let r = from; r <= to; r++) if (taken[lane]?.has(r)) return false;
    return true;
  };
  for (const row of rows)
    for (const v of [...row].sort((a, b) => ids.indexOf(a) - ids.indexOf(b))) {
      const parent = prev.get(v)?.[0];
      const to = rank.get(v);
      const from = parent === undefined ? to : rank.get(parent) + 1;
      let lane = parent === undefined ? 0 : laneOf.get(parent);
      if (parent !== undefined && goesOn(parent) !== v) lane++;
      while (!isFree(lane, from, to)) lane++;
      laneOf.set(v, lane);
      taken[lane] ??= new Set();
      for (let r = from; r <= to; r++) taken[lane].add(r);
    }
  const rooms = taken.map((_, lane) => {
    const sizes = [...laneOf].filter(([, x]) => x === lane).map(([v]) => info.get(v).c);
    return [0, 1].map((i) => Math.max(0, ...sizes.map((c) => c[i])));
  });
  const middles = [];
  rooms.forEach(([before], lane) => {
    middles.push(lane ? middles[lane - 1] + rooms[lane - 1][1] + gapC + before : before);
  });
  return new Map([...laneOf].map(([v, lane]) => [v, middles[lane]]));
}
