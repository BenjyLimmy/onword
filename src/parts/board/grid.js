// The columns and rows of a board. They have room for all that ever comes, so they stand where they are all through the film.

import { clamp } from '../../part/index.js';
import { isWay, kindOf } from './scenes.js';

/** The picture, with a margin round it. */
export const FULL = { x: 40, y: 52, w: 1840, h: 988 };
/** The smallest words have 36 px at the least growth. What does not fit then is refused, and drawn so much smaller that all of it is seen. */
const GROWTH = { least: 0.82, most: 1.7, close: 2.2 };
/** What an author may ask for. */
export const LETTERS = { least: GROWTH.least, most: GROWTH.close };
const LEAST_DRAWN = 0.4;
const GAP_PX = { w: { least: 56, most: 220 }, h: { least: 54, most: 120 } };
/** So much larger than what is in it a thing may get. */
const WIDER = { usual: 1.3, close: 2 };
const FOOT_GAP_PX = 56;
const HALVINGS = 12;

export const cellOf = ({ at: [column, row] }) => {
  const [c, r] = [column, row].map((v) => (Array.isArray(v) ? v : [v, v]));
  return { w: [c[0] - 1, c[1] - 1], h: [r[0] - 1, r[1] - 1] };
};

/** Things without a place: words go to the foot, everything else into the next free column. */
export function placed(scenes) {
  const first = new Map();
  let last = 0;
  for (const scene of scenes)
    for (const [key, value] of Object.entries(scene)) {
      if (isWay(key) || value.in !== undefined) continue;
      if (value.at) last = Math.max(last, ...[value.at[0]].flat());
      else if (value.x === undefined && value.y === undefined && kindOf(key, value) !== 'words')
        if (!first.has(key)) first.set(key, ++last);
    }
  return (key, value) =>
    value.at || !first.has(key) ? value : { ...value, at: [first.get(key), 1] };
}

const valueAt = (pairs, g) => Math.max(0, ...pairs.map(([a, b]) => a * g + b));

/**
 * `things`: { cell, needs } of all that ever stands in a cell. `footAt(g)`: how wide and high the words at the foot of the picture are at this growth.
 * `letters`: the growth that the author asks for; `isClose`: a few things of a larger board, which fill the picture. Gives { growth, columns, rows, most }, and what does not fit; `most`: the largest growth that does.
 */
export function gridOf(things, footAt, { letters, isClose }) {
  const roomAt = (g) => {
    const { h } = footAt(g);
    return { w: FULL.w, h: FULL.h - (h ? h + FOOT_GAP_PX : 0) };
  };
  const count = (axis) => Math.max(0, ...things.map(({ cell }) => cell[axis][1] + 1));
  const longs = (axis, g) => {
    const list = Array.from({ length: count(axis) }, () => 0);
    const gap = GAP_PX[axis].least;
    const inOrder = [...things].sort((a, b) => spanOf(a, axis) - spanOf(b, axis));
    for (const { cell, needs } of inOrder) {
      const [from, to] = cell[axis];
      const span = to - from + 1;
      const has = list.slice(from, to + 1).reduce((sum, v) => sum + v, 0) + (span - 1) * gap;
      const more = (valueAt(needs[axis], g) - has) / span;
      if (more > 0) for (let i = from; i <= to; i++) list[i] += more;
    }
    return list;
  };
  const needed = (axis, g) => {
    const list = longs(axis, g);
    return list.reduce((sum, v) => sum + v, 0) + Math.max(0, list.length - 1) * GAP_PX[axis].least;
  };
  const fits = (g) => {
    const room = roomAt(g);
    return footAt(g).w <= FULL.w && ['w', 'h'].every((axis) => needed(axis, g) <= room[axis]);
  };
  const most = largest(fits, isClose || letters ? GROWTH.close : GROWTH.most);
  const growth = Math.min(most, letters ?? most);
  const wider = isClose ? WIDER.close : WIDER.usual;
  const room = roomAt(growth);
  const least = roomAt(GROWTH.least);
  const over = ['w', 'h'].filter((axis) => needed(axis, GROWTH.least) > least[axis]);
  return {
    growth,
    most,
    room,
    columns: spread(longs('w', growth), room.w, { from: FULL.x, gap: GAP_PX.w, wider }),
    rows: spread(longs('h', growth), room.h, { from: FULL.y, gap: GAP_PX.h, wider }),
    tooMuch: over.map((axis) => ({
      axis,
      needs: Math.ceil(needed(axis, GROWTH.least)),
      has: Math.round(least[axis]),
      longs: longs(axis, GROWTH.least),
    })),
  };
}

const spanOf = ({ cell }, axis) => cell[axis][1] - cell[axis][0];

function largest(fits, most) {
  let [low, high] = fits(GROWTH.least) ? [GROWTH.least, most] : [LEAST_DRAWN, GROWTH.least];
  if (fits(high)) return high;
  for (let i = 0; i < HALVINGS; i++) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  return low;
}

/** What is left over goes into the gaps, then into the things, then round all of it. */
function spread(longs, room, { from, gap: { least, most }, wider: widest }) {
  const sum = longs.reduce((a, b) => a + b, 0);
  const gaps = Math.max(0, longs.length - 1);
  let free = room - sum - gaps * least;
  const wider = clamp(1 + (free * 0.5) / Math.max(1, sum), 1, widest);
  free -= sum * (wider - 1);
  const gap = gaps ? least + clamp(free / gaps, Math.min(0, free / gaps), most - least) : 0;
  let at = from + Math.max(0, room - sum * wider - gaps * gap) / 2;
  return longs.map((v) => {
    const one = { at, long: v * wider };
    at += one.long + gap;
    return one;
  });
}

/** The box of a cell, or of several. */
export function boxOfCell({ columns, rows }, { w, h }) {
  const [a, b, c, d] = [columns[w[0]], columns[w[1]], rows[h[0]], rows[h[1]]];
  return { x: a.at, y: c.at, w: b.at + b.long - a.at, h: d.at + d.long - c.at };
}
