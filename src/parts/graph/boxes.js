// The boxes of the nodes in the room the graph was given.

import { clamp, mix } from '../../part/index.js';

/** Between the closest, the usual and the widest arrangement, whatever the room asks for; the same for all states but those with another node opened. */
export function placeMixer(plan, s, { opened }) {
  const rooms = plan.down ? [s.h, s.w] : [s.w, s.h];
  const lengthOf = (level, axis) => {
    const { from, to } = level.group.get(opened);
    return to[axis] - from[axis];
  };
  const ways = rooms.map((room, axis) => {
    const [close, usual, wide] = plan.levels.map((level) => lengthOf(level, axis));
    const [i, least, most] = room < usual ? [0, close, usual] : [1, usual, wide];
    const p = clamp((room - least) / Math.max(most - least, 1));
    return { from: plan.levels[i], to: plan.levels[i + 1], p };
  });
  /** A number of every level, along (0) or across (1), as it is in this room. */
  const mixed = (axis, read) => {
    const { from, to, p } = ways[axis];
    return mix(read(from), read(to), p);
  };
  const offsets = rooms.map(
    (room, axis) =>
      (room - mixed(axis, (level) => lengthOf(level, axis))) / 2 -
      mixed(axis, (level) => level.group.get(opened).from[axis]),
  );
  return (axis, read) => mixed(axis, read) + offsets[axis];
}

/** Where the nodes of state k stand: Map(node -> box). A node that is hung elsewhere first runs along, below the line it joins, and only then up into it. */
export function boxesInState(g, plan, k, mixed) {
  const { t, id, rect } = plan.states[k];
  const isRunning = (move) => move.t <= t + 1e-6 && move.until > t + 1e-6;
  return new Map(
    [...id].map(([node, name]) => {
      const move = k > 0 && g.moves.find((m) => isRunning(m) && m.nodes.has(node));
      const old = move && plan.states[k - 1].id.get(node);
      const along = mixed(0, (level) => level.places[k].get(name)[0]);
      const across = old
        ? mixed(1, (level) => level.places[k - 1].get(old)[1])
        : mixed(1, (level) => level.places[k].get(name)[1]);
      const { w, h } = rect.get(node);
      const [x, y] = plan.down ? [across, along] : [along, across];
      return [node, { x: x - w / 2, y: y - h / 2, w, h }];
    }),
  );
}

/** The same with what stands round each node: its label, what it holds. */
export const outlinesOf = ({ rect }, boxes) =>
  new Map(
    [...boxes].map(([node, { x, y, w, h }]) => {
      const { top, right, bottom, left } = rect.get(node).pad;
      return [node, { x: x - left, y: y - top, w: w + left + right, h: h + top + bottom }];
    }),
  );
