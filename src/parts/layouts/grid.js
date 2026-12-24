// The layout grid.

import { across, gapBetween, shareOut } from '../../layout/index.js';
import { isOptions } from '../../part/index.js';
import { keepShape } from './aligned.js';
import { GAP_PROP, nodesAt, total, widenedGaps } from './gaps.js';
import { layout } from './layout.js';

const largest = (list) => Math.max(0, ...list);

/** Columns (axis 0) and rows (axis 1) as wide and high as their largest part. `sizes`: one length for each; `between`: the gaps along each axis. */
function gridTracks({ columns, kids, gap: kind }) {
  const n = Math.max(1, columns);
  const counts = [Math.min(n, kids.length), Math.ceil(kids.length / n)];
  const indexOn = (axis, j) => (axis ? Math.floor(j / n) : j % n);
  const eachTrack = (count, make) => Array.from({ length: Math.max(0, count) }, (_, i) => make(i));

  const sizes = (axis, sizeOf) =>
    eachTrack(counts[axis], (i) =>
      largest(kids.filter((_, j) => indexOn(axis, j) === i).map((kid) => sizeOf(kid))),
    );
  const gapAfter = (axis, i) => {
    const gaps = kids.flatMap((kid, j) => {
      const next = kids[axis ? j + n : j + 1];
      return next && indexOn(axis, j) === i
        ? [gapBetween(nodesAt(kid), nodesAt(next), !axis, kind)]
        : [];
    });
    return {
      least: largest(gaps.map((g) => g.least)),
      wish: largest(gaps.map((g) => g.wish)),
    };
  };
  const between = [0, 1].map((axis) => eachTrack(counts[axis] - 1, (i) => gapAfter(axis, i)));
  return { n, sizes, between };
}

/** Where each column or row begins and how long it is, in the room there is. */
function placeTracks({ sizes, between }, axis, room) {
  const own = sizes(axis, (kid) => (axis ? kid.h : kid.w));
  const min = sizes(axis, (kid) => kid.min[axis]);
  const max = sizes(axis, (kid) => kid.max[axis]);
  const wishes = between[axis];
  const gaps = widenedGaps(wishes, room - total(own) - total(wishes.map((g) => g.least)));
  const lengths = shareOut(
    own.map((v, i) => ({ w: v, h: v, min: [min[i], min[i]], max: [max[i], max[i]] })),
    axis,
    room - total(gaps),
  );
  let at = (room - total(lengths) - total(gaps)) / 2;
  return lengths.map((length, i) => {
    const from = at;
    at += length + (gaps[i] ?? 0);
    return [from, length];
  });
}

const gridLayout = layout('grid', {
  doc: 'grid(columns, ...parts, { gap, label })',
  example: "grid(2, box('a'), box('b'), box('c'), box('d'))",
  props: { columns: ['fixed', 3], ...GAP_PROP },
  size(s) {
    const { sizes, between } = gridTracks(s);
    const sum = (axis, sizeOf, room) =>
      total(sizes(axis, sizeOf)) + total(between[axis].map((g) => g[room]));
    return {
      w: sum(0, (kid) => kid.w, 'least'),
      h: sum(1, (kid) => kid.h, 'least'),
      min: [sum(0, (kid) => kid.min[0], 'least'), sum(1, (kid) => kid.min[1], 'least')],
      max: [sum(0, (kid) => kid.max[0], 'wish'), sum(1, (kid) => kid.max[1], 'wish')],
    };
  },
  place(s, w, h) {
    const tracks = gridTracks(s);
    const columns = placeTracks(tracks, 0, w);
    const rows = placeTracks(tracks, 1, h);
    return s.kids.map((kid, j) => {
      const [x, wide] = columns[j % tracks.n];
      const [y, high] = rows[Math.floor(j / tracks.n)];
      const [bw, bh] = keepShape(kid, across(kid, 0, wide), across(kid, 1, high));
      return { x: x + (wide - bw) / 2, y: y + (high - bh) / 2, w: bw, h: bh };
    });
  },
});

export const grid = Object.assign(
  (columns, ...rest) => {
    const options = isOptions(rest.at(-1)) ? rest.pop() : {};
    return gridLayout(...rest, { columns, ...options });
  },
  { def: gridLayout.def },
);
