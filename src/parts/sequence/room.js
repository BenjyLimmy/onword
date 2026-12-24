// The room of the lanes and the rows.

import { clamp, mix, rig } from '../../part/index.js';
import { LOCKED_PX } from '../shared/message.js';
import { isCall } from './call.js';
import { heldHeight, measureHeads } from './heads.js';
import {
  ARROW_GAP_PX,
  FOOT_PX,
  FULL_PX,
  HEAD_GAP_PX,
  LANE_GAP_PX,
  LEAST_ROWS,
  LOAD_PX,
  ROW_PX,
  WORD_STYLE,
} from './measures.js';
import { isNote, noteSize } from './note.js';

/** Sequences over the same machines are one place: they share the lanes, the height of a row, and where the lanes begin. */
export function measureRoom(node, pen, kids) {
  const sequences = overSameActors(node);
  const { heads, headsEnd } = measureHeads(node, kids, sequences);
  const top = headsEnd + heldHeight(node.actors) + HEAD_GAP_PX - 16;
  const pieces = sequences.flatMap((q) => [...q.ever]);
  const rows = countRows(pieces);
  const step = clamp((FULL_PX.h - top - FOOT_PX) / rows, ROW_PX.least, ROW_PX.usual);
  const { gaps, side } = neededWidths(node.actors, pen, heads, pieces);
  const gap = Math.max(LANE_GAP_PX.usual, ...gaps);
  const widest = Math.max(gap, LANE_GAP_PX.most);
  return {
    heads,
    headsEnd,
    top,
    rows: countRows([...node.ever]),
    gaps,
    gap,
    side,
    size: [2 * side + gaps.length * gap, top + rows * step + FOOT_PX],
    least: [2 * side + sum(gaps), top + rows * ROW_PX.least + FOOT_PX],
    most: [
      Math.max(2 * side + gaps.length * widest, FULL_PX.w),
      top + rows * ROW_PX.most + FOOT_PX,
    ],
  };
}

const sum = (list) => list.reduce((a, b) => a + b, 0);

const overSameActors = ({ actors }) =>
  rig.film.nodes.filter(
    (x) =>
      x.def.name === 'sequence' &&
      x.actors.length === actors.length &&
      x.actors.every((actor, i) => actor === actors[i]),
  );

function countRows(pieces) {
  const said = pieces.filter((x) => isCall(x) || isNote(x));
  const ends = said.map(({ tracks }) => tracks.row.target() + tracks.high.target());
  return Math.max(LEAST_ROWS, ...ends);
}

/** What the heads, the notes and the messages need: `gaps` from lane to lane, and `side`, outside the first and the last. */
function neededWidths(actors, pen, heads, pieces) {
  const gaps = heads.slice(1).map((head, i) => (heads[i].side + head.side) / 2 + 48);
  let side = Math.max(heads[0].side, heads.at(-1).side) / 2;
  const widen = (i, w) => {
    if (i in gaps) gaps[i] = Math.max(gaps[i], w);
  };
  for (const x of pieces)
    if (isNote(x)) {
      const i = actors.indexOf(x.of);
      const half = noteSize(pen, x.text).w / 2;
      if (i === 0 || i === actors.length - 1) side = Math.max(side, half);
      widen(i - 1, half + 60);
      widen(i, half + 60);
    } else if (isCall(x)) {
      const [a, b] = x.ends.map((end) => actors.indexOf(end));
      const dir = Math.sign(b - a);
      const beside = x.load ? Math.min(b, b - dir) : Math.min(a, a + dir); // where it comes to rest
      widen(beside, widestOf(x, pen) + 2 * ARROW_GAP_PX + 60);
    }
  return { gaps, side };
}

/** The width of a message, for all it ever says. */
function widestOf({ load, tracks }, pen) {
  if (load) return LOAD_PX.w;
  if (tracks.locked.target()) return LOCKED_PX;
  const texts = tracks.text.values();
  return Math.max(...texts.map((text) => pen.measure(String(text ?? ''), WORD_STYLE)));
}

/** The middles of the lanes in this width: evenly spaced, or as each pair needs when it is narrow. */
export function laneMiddles({ gaps, gap, side }, w) {
  const room = w - 2 * side;
  const even = gaps.length * gap;
  const least = sum(gaps);
  const p = clamp((room - least) / Math.max(even - least, 1));
  const middles = [side];
  for (const need of gaps)
    middles.push(middles.at(-1) + (room >= even ? room / gaps.length : mix(need, gap, p)));
  return middles;
}
