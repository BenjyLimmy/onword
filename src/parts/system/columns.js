// The columns of a system, and how large its words are: what two systems have in common stands in both at the same x.

import { clamp, rig } from '../../part/index.js';
import {
  BESIDE_PX,
  CODE_STYLE,
  CROSS_PX,
  EDGE_PX,
  HEAD_PX,
  ICON_PX,
  INSET_PX,
  LEVEL_PX,
  NAME_STYLE,
  PLACE_STYLE,
  SIDE_PX,
} from '../shared/plate.js';
import { countLevels, giveLevels } from './levels.js';
import {
  FOOT_PX,
  FULL_PX,
  GAP_PX,
  GROWTH,
  HIGH_PX,
  LEAST_DRAWN,
  LOW_PX,
  MARGIN_PX,
  OVER_PX,
  TITLE_PX,
} from './measures.js';
import { seatWidth } from './place.js';

const HALVINGS = 12;
/** Between a name and what stands at its right. */
const APART_PX = 24;
/** So much wider than what is in it a thing gets, where there is room. */
const MOST_WIDER = 1.5;

/** Everything about these systems that is the same all through the film. */
export function measureColumns(pen, system) {
  const systems = systemsWith(system);
  const columns = columnsOf(systems);
  const count = countLevels(systems);
  const seats = new Map();
  for (const one of systems) {
    giveLevels(one, count);
    for (const thing of one.things)
      for (const place of [...thing.places, thing.head].filter(Boolean))
        seats.set(place, seatWidth(pen, place));
  }
  for (const thing of columns.flat()) thing.isOver = false;
  const widthsAt = (growth) =>
    columns.map((things) => Math.max(...things.map((x) => widthOf(pen, x, seats, growth))));
  const needs = (growth, gap) => sum(widthsAt(growth)) + (columns.length - 1) * gap;
  const room = FULL_PX.w - 2 * MARGIN_PX;
  if (needs(GROWTH.least, GAP_PX.least) > room) putNamesUnder(pen, columns, seats, count);
  const growth = largest((g) => needs(g, g < GROWTH.least ? GAP_PX.least : GAP_PX.easy) <= room);
  return {
    systems,
    columns,
    count,
    seats,
    widthsAt,
    growth,
    room,
    least: Math.ceil(needs(GROWTH.least, GAP_PX.least)) + 2 * MARGIN_PX,
  };
}

/** The systems that ever stand in one layout with this one. */
function systemsWith(system) {
  const layouts = (rig.film?.nodes ?? []).filter(({ def }) => def.layout);
  const found = new Set([system]);
  for (const one of found)
    for (const { ever } of layouts)
      if (ever.has(one)) for (const kid of ever) if (kid.def === system.def) found.add(kid);
  return [...found].sort((a, b) => a.id - b.id);
}

/** Things of one name share a column. The order is that in which they were written. */
function columnsOf(systems) {
  const columns = [];
  for (const { things } of systems) {
    let last = -1;
    for (const x of things) {
      let i = columns.findIndex(([first]) => sameName(first, x));
      if (i < 0) {
        i = last + 1;
        columns.splice(i, 0, []);
      }
      columns[i].push(x);
      last = Math.max(last, i);
    }
  }
  columns.forEach((things, i) => {
    for (const x of things) x.column = i;
  });
  return columns;
}

const sameName = (a, b) => a.tracks.name.first === b.tracks.name.first;
const sum = (list) => list.reduce((a, b) => a + b, 0);

function largest(fits) {
  let [low, high] = [LEAST_DRAWN, GROWTH.most];
  if (fits(high)) return high;
  for (let i = 0; i < HALVINGS; i++) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  return low;
}

const BELOW_PX = FOOT_PX + EDGE_PX + MARGIN_PX;

/** How the height is shared out: `growth` of the words, `head` of a thing, `step` from level to level. */
export function heightsIn(h, count, most) {
  const inner = h - TITLE_PX - BELOW_PX;
  const step = inner / (count + HEAD_PX / LEVEL_PX.usual);
  const growth = clamp(step / LEVEL_PX.usual, Math.min(GROWTH.least, most), most);
  const head = HEAD_PX * growth;
  return { growth, head, step: (inner - head) / count };
}

/** The least and the most height that a system has a use for. */
export function heightsFor(count, growth) {
  const high = (step, g) => TITLE_PX + HEAD_PX * g + count * step + BELOW_PX;
  return [
    Math.min(LOW_PX, high(LEVEL_PX.least, GROWTH.least)),
    clamp(high(LEVEL_PX.usual * growth * MOST_APART, growth), HIGH_PX, FULL_PX.h),
  ];
}
const MOST_APART = 1.5;

/** Where not all names have room beside their signs, those stand under them that are wider than what their thing holds. */
function putNamesUnder(pen, columns, seats, count) {
  const { step } = heightsIn(LOW_PX, count, GROWTH.most);
  for (const things of columns)
    if (things.every((one) => isNarrow(pen, one, seats) && hasRoomUnder(one, step)))
      for (const one of things) one.isOver = true;
}

const isNarrow = (pen, one, seats) =>
  titleWidth(pen, one, seats) > bodyWidth(pen, one, seats) + insetOf(one);

function hasRoomUnder({ lines, places }, step) {
  if (lines.length || places.some(({ tracks }) => tracks.name.first)) return false;
  return HEAD_PX + Math.min(...places.map(({ level }) => level)) * step > OVER_PX;
}

/** What a thing needs at this growth of the words, in px. */
const widthOf = (pen, one, seats, growth) =>
  Math.max(
    titleWidth(pen, one, seats) * growth,
    bodyWidth(pen, one, seats) * growth + insetOf(one),
  );

const insetOf = ({ places }) => 2 * INSET_PX + (places.length ? INSET_PX : 0);

/** The sign, the name and what stands at the right of it, at growth 1. */
function titleWidth(pen, { tracks, head, isOver }, seats) {
  const name = Math.max(
    ...tracks.name.values().map((text) => pen.measure(String(text), NAME_STYLE)),
  );
  if (isOver) return name + 2 * SIDE_PX + 2 * INSET_PX;
  const dies = tracks.state.values().includes('no');
  const right = Math.max(head ? seats.get(head) + APART_PX : 0, dies ? CROSS_PX : 0);
  return name + (tracks.icon.first ? ICON_PX + BESIDE_PX : 0) + right + 2 * SIDE_PX;
}

/** The widest of its lines and places, at growth 1. */
function bodyWidth(pen, { lines, places }, seats) {
  const rows = places.map((place) => {
    const seat = seats.get(place);
    const { first } = place.tracks.name;
    return first ? pen.measure(first, PLACE_STYLE) + SIDE_PX + APART_PX + seat : seat;
  });
  const code = lines.map(({ text }) => pen.measure(text, CODE_STYLE) + 2 * SIDE_PX);
  return Math.max(0, ...rows, ...code);
}

/** Of each column where it begins and how wide it is; what the gaps cannot use the plates get. */
export function columnsIn({ columns, widthsAt, room }, growth) {
  const widths = widthsAt(growth);
  const gaps = columns.length - 1;
  const free = room - sum(widths);
  const gap = gaps ? clamp(free / gaps, GAP_PX.least, GAP_PX.most) : 0;
  const wide = columns.map((things) => things.some((x) => x.lines.length || x.places.length));
  const more = Math.max(0, free - gap * gaps) / Math.max(1, wide.filter(Boolean).length);
  const own = widths.map((w, i) => (wide[i] ? Math.min(w + more, w * MOST_WIDER) : w));
  let x = MARGIN_PX + Math.max(0, room - sum(own) - gap * gaps) / 2;
  return own.map((w) => {
    const column = { x, w };
    x += w + gap;
    return column;
  });
}
