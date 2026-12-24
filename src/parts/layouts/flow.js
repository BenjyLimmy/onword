// The layouts row and col.

import { across, shareOut } from '../../layout/index.js';
import { clamp, rig } from '../../part/index.js';
import {
  alignedGrid,
  asCards,
  bodyMargins,
  keepShape,
  levelLists,
  middleAcross,
  UNSEEN_PX,
} from './aligned.js';
import { GAP_PROP, gapsBetween, total, widenedGaps } from './gaps.js';
import { layout } from './layout.js';

const FLOW_PROPS = { ...GAP_PROP, align: ['fixed', 'center'], lined: 'fixed' };

/** The names of the lengths along a flow and across it; axis 0: a row, 1: a column. */
const SIDES = [
  ['w', 'h'],
  ['h', 'w'],
];

function flow(name, axis, doc, example) {
  /** A row that grew too wide for the frame stands as a column. */
  const axisOf = (node) => (node.stacked ? 1 : axis);
  return layout(name, {
    doc,
    example,
    props: FLOW_PROPS,
    size(s) {
      return sizeOfFlow(this, s, axisOf(this));
    },
    place(s, w, h) {
      return placeInFlow(this, s, w, h, axisOf(this));
    },
  });
}

/** The kids as cards and as a grid, and where the middle of each lies across the flow. */
function alignKids(s, axis) {
  const grid = alignedGrid(axis ? s.kids : levelLists(asCards(s.kids)), axis, s.lined);
  const { kids } = grid;
  const middleOf = (i, size) => {
    if (!grid.isMember(i)) return middleAcross(kids[i], 1 - axis, size);
    const [before, after] = bodyMargins(kids[i], 1 - axis);
    return (before + size - after) / 2;
  };
  return { kids, grid, middleOf };
}

function sizeOfFlow(node, s, axis) {
  const cross = 1 - axis;
  const [long, wide] = SIDES[axis];
  const { kids, grid, middleOf } = alignKids(s, axis);
  const between = gapsBetween(s, !axis);
  node.inside = { kids, between };
  // named when the picture is too large
  const isLonger = grid.shared && grid.more > UNSEEN_PX;
  node.lined = isLonger
    ? { axis: cross, more: grid.more, kids: grid.lines.map((kid) => kid.node) }
    : null;

  const most = (f) => Math.max(0, ...kids.map(f));
  const along = (size, room) => total(kids.map(size)) + total(between.map((g) => g[room]));
  const across = (size) => {
    if (s.align !== 'center') return most((kid) => size(kid));
    return (
      most((kid, i) => middleOf(i, size(kid))) +
      most((kid, i) => size(kid) - middleOf(i, size(kid)))
    );
  };
  const pair = (a, b) => (axis ? [b, a] : [a, b]);
  return {
    [long]: along((kid) => kid[long], 'least'),
    [wide]: across((kid) => kid[wide]),
    min: pair(
      along((kid) => kid.min[axis], 'least'),
      across((kid) => kid.min[cross]),
    ),
    max: pair(
      along((kid) => kid.max[axis], 'wish'),
      across((kid) => kid.max[cross]),
    ),
  };
}

function placeInFlow(node, s, w, h, axis) {
  const cross = 1 - axis;
  const [long, wide] = SIDES[axis];
  const [room, side] = axis ? [h, w] : [w, h];
  const { kids, grid, middleOf } = alignKids(s, axis);
  /** The grid this flow is itself a line of. */
  const own = node.shared?.items.length === kids.length ? node.shared : null;
  const items = own?.items ?? kids;
  const wishes = own?.between ?? gapsBetween(s, !axis);
  const spare = room - total(items.map((x) => x[long])) - total(wishes.map((g) => g.least));
  const between = widenedGaps(wishes, spare);
  const lengths = shareOut(items, axis, room - total(between));

  const boxes = kids.map((kid, i) => {
    // in a grid a frame fills its place, so that equal things look equal
    const isAsWide = own && !kid.node.framed;
    const length = isAsWide
      ? Math.min(lengths[i], Math.max(kid[long], Math.min(lengths[i], kid.max[axis])))
      : lengths[i];
    const width = across(kid, cross, side);
    const [w, h] = axis ? keepShape(kid, width, length) : keepShape(kid, length, width);
    return { w, h };
  });
  shareContentSize(kids, grid, s.align, cross, boxes);

  const before = boxes.map((box, i) => middleOf(i, box[wide]));
  const after = boxes.map((box, i) => box[wide] - before[i]);
  const line = (side + Math.max(0, ...before) - Math.max(0, ...after)) / 2;
  const taken = own ? lengths : boxes.map((box) => box[long]);
  let at = (room - total(between) - total(taken)) / 2;
  return boxes.map((box, i) => {
    const spareAcross = side - box[wide];
    const c =
      s.align === 'center'
        ? clamp(line - before[i], 0, Math.max(0, spareAcross))
        : offsetAt(s.align, spareAcross);
    const from = own ? at + offsetInGrid(own, i, kids[i], lengths[i], box[long], axis) : at;
    at += taken[i] + (between[i] ?? 0);
    return axis ? { ...box, x: c, y: from } : { ...box, x: from, y: c };
  });
}

const offsetAt = (align, spare) => (align === 'start' ? 0 : spare);

/** The kids that make a grid get one length for their content, and know what they share. */
function shareContentSize(kids, { shared, isMember }, align, axis, boxes) {
  const [wide] = SIDES[axis];
  for (const kid of kids) kid.node.shared = null;
  if (!shared) return;
  shared.align = align;
  const members = kids
    .map((kid, i) => ({ node: kid.node, box: boxes[i], margins: bodyMargins(kid, axis) }))
    .filter((_, i) => isMember(i));
  const content = Math.min(
    ...members.map(({ box, margins: [before, after] }) => box[wide] - before - after),
  );
  for (const { node, box, margins } of members) {
    const [before, after] = margins;
    box[wide] = content + before + after;
    node.shared = shared;
  }
}

/** Where a thing stands along its place in a grid, so that its body is level with those beside it: with their middles, or where the row says so with their beginnings or ends. */
function offsetInGrid(grid, i, kid, room, size, axis) {
  const { over } = grid.items[i];
  const [long] = SIDES[axis];
  const inRoom = (v) => clamp(v, 0, Math.max(0, room - size));
  if (grid.align === 'center') {
    const middle = (k) => middleAcross(k, axis, k[long]);
    const head = Math.max(...over.map(middle));
    const foot = Math.max(...over.map((k) => k[long] - middle(k)));
    return inRoom((room - head - foot) / 2 + head - middleAcross(kid, axis, size));
  }
  const [from, to] = axis ? ['top', 'bottom'] : ['left', 'right'];
  const inset = (end) =>
    Math.max(...over.map((k) => k.node.naturalSize.pad[end])) - kid.node.naturalSize.pad[end];
  return inRoom(grid.align === 'start' ? inset(from) : room - size - inset(to));
}

export const row = flow(
  'row',
  0,
  "row(...parts, { gap: 'near'|'none', align: 'start'|'end', lined, label, size }); .add(x, { before }) .insert(i, x) .remove(x) .swap(old, fresh) .fold() .unfold(); .set({ label }) draws a frame round it, with label as its title; size: 'l' makes the title larger. lined: true: columns in it with equally many things stand level, also where that makes the picture larger, by their middles or as align says; false: never",
  "row(box('a'), box('b'))",
);
rig.row = row;

export const col = flow(
  'col',
  1,
  "col(...parts, { gap: 'near'|'none', align: 'start'|'end', label }); the verbs of row",
  "col(text('one'), text('two'))",
);
