// Measures and places of the items of a list.

import { FRAME } from '../../layout/index.js';
import { centred, isInOrder } from '../shared/order.js';
import { asText } from '../shared/row-pieces.js';
import { DEPTH_PX, ELLIPSIS, INDENT_PX, item, ROW_PX, SLOT_PX } from './item.js';

/** For the numbers of the places: under a list that goes across, before one that goes down. */
const NUMBERS_BELOW_PX = 54;
const NUMBERS_BEFORE_PX = 56;

export const countItems = (kids) => kids.filter(isInOrder).length;

export const isNumbered = (node) => {
  const first = node.tracks.index.target();
  return first !== null && first !== undefined && first !== false;
};

/** The room under a list that goes across. */
export const roomBelow = (node) => (isNumbered(node) ? NUMBERS_BELOW_PX : 0);

/**
 * Gives a list its `geometry`: the length of `one` place along it and its `breadth`, the same all through the film; `lead`, the room before it;
 * and how many places lie in one line (`per`) before the next begins, a `step` under it or beside it.
 */
export function measurePlaces(node, pen, kids = []) {
  const scale = node.read().px / 40;
  const words = widestText(node, pen, 40 * scale);
  const others = kids.filter((k) => k.node.def !== item.def);
  const wide = Math.max(0, ...others.map((k) => k.w));
  const high = Math.max(0, ...others.map((k) => k.h));
  const like = node.like?.geometry ?? { one: 0, breadth: 0 };
  let one = Math.max(ROW_PX * scale, high ? high + 20 : 0, like.one);
  let breadth = Math.max(180 * scale, Math.ceil(words + 2 * INDENT_PX), wide + 40, like.breadth);
  let lead = isNumbered(node) ? NUMBERS_BEFORE_PX : 0;
  if (node.tracks.across.target()) {
    one = Math.max(SLOT_PX * scale, Math.ceil(words + 52), wide + 28, like.one);
    breadth = Math.max(SLOT_PX * scale, high + 24, like.breadth);
    lead = 0;
  }
  node.geometry = { one, breadth, lead, ...linesOfPlaces(node, one, breadth, lead) };
  return node.geometry;
}

/** Of all that its items ever say. */
function widestText(node, pen, size) {
  const texts = [...node.ever]
    .filter((k) => k.def === item.def)
    .flatMap(({ tracks: { text } }) => text.values())
    .map((v) => asText(typeof v === 'function' ? v() : v))
    .filter((text) => text !== ELLIPSIS);
  return Math.max(0, ...texts.map((text) => pen.measure(text, { size, weight: 600 })));
}

/** All places lie in one line while they fit the frame. */
function linesOfPlaces(node, one, breadth, lead) {
  const { across, up, columns, capacity } = node.now;
  const slots = Math.max(capacity, 1, ...node.members.values().map(countItems));
  const step = across ? breadth + DEPTH_PX + roomBelow(node) + 28 : breadth + lead + 36;
  if (columns) return { per: across ? columns : Math.ceil(slots / columns), step };
  const title = node.tracks.label.target() ? 60 : 0;
  const room = across ? FRAME.w : FRAME.h - DEPTH_PX - title;
  const fit = Math.max(1, Math.floor((room + 1) / one));
  if (up || slots <= fit) return { per: Infinity, step };
  return { per: Math.ceil(slots / Math.ceil(slots / fit)), step };
}

/** The block that n places make: how many in its longest line, and how many lines. */
export const blockSize = ({ per }, n) => ({
  long: Math.min(n, per),
  lines: Math.max(1, Math.ceil(n / per)),
});

/** How far the block stands from the corner of its room: nothing, or the middle after .keep(). */
export function centredOffset(node, w, h, n, since) {
  if (!centred(node, since)) return [0, 0];
  const { one, breadth, lead, per, step } = node.geometry;
  const { across, up } = node.now;
  const { long, lines } = blockSize(node.geometry, n);
  const thick = (lines - 1) * step + breadth;
  if (across) {
    const spare = h - DEPTH_PX - roomBelow(node) - thick;
    return [(w - long * one) / 2, Math.max(0, spare) / 2];
  }
  const line = per < Infinity ? breadth : Math.max(breadth, w - lead);
  const down = (h - DEPTH_PX - long * one) / 2;
  return [Math.max(0, w - lead - (lines > 1 ? thick : line)) / 2, up ? -down : down];
}
