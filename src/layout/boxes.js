// Where everything in a phase would stand if nothing were shifted.
import { PX } from '../part/index.js';
import { current, scaleOf } from './current.js';
import { FRAME, LATER, OFF_MIDDLE } from './measures.js';
import { natural, stripsRound } from './natural.js';
import { framedHere } from './phases.js';
import { placePhase } from './place.js';

/**
 * How far a picture may reach beyond its room, in px: to the sides, and up and down where no line
 * runs round it.
 */
const BEYOND = 32;

/**
 * The places of a phase, unshifted: `{ node, box, inside }`, `inside` the places of what a layout
 * holds. A thing that changes its layout in this phase has a place in both.
 */
export function placesUnshifted(phase, k) {
  const inside = new Map();
  const { shift } = phase;
  current.phase = phase;
  phase.shift = null;
  const size = natural(phase.root, phase.t);
  current.trial = { at: [0, 0], k: 1, inside };
  placePhase(phase, size, k, () => {});
  current.trial = null;
  phase.shift = shift;
  return inside.get(phase.root);
}

const allPlaces = (place) => [place, ...[...place.inside.values()].flatMap(allPlaces)];

const boxAround = (list) => {
  const x = Math.min(...list.map((b) => b[0]));
  const y = Math.min(...list.map((b) => b[1]));
  return [
    x,
    y,
    Math.max(...list.map((b) => b[0] + b[2])) - x,
    Math.max(...list.map((b) => b[1] + b[3])) - y,
  ];
};

/**
 * The box of what is there of a thing at t. A titled frame keeps the size of all that has stood in
 * it since the phase began. `told` hears the box of every frame.
 */
export function visibleBox(phase, place, t, told, whole = false) {
  const { node, box: own, inside } = place;
  if (isEmptyGroup(place)) return null;
  const closed = !node.def.layout || node.def.lanes || !inside.size;
  if (closed || node.tracks.folded?.target(phase.t) > 0.5) {
    if (node.def.layout) told?.(node, own, own);
    return phase.opens ? withoutRoomRound(node, own, t) : own;
  }
  const framed = framedHere(node);
  const kept = whole || framed;
  const list = [...inside.values()]
    .filter(({ node: x }) => isThere(node, x, phase, t, kept))
    .map((p) => ({ p, box: visibleBox(phase, p, t, null, kept) }))
    .filter((o) => o.box);
  evenFrames(list, node.def.name === 'row' && !node.stacked ? 1 : 0);
  if (told)
    for (const { p, box } of list) {
      visibleBox(phase, p, t, told, kept);
      if (isFrame(p)) told(p.node, p.box, box);
    }
  const boxes = list.map((o) => o.box);
  if (framed) return frameRound(place, boxes);
  return boxes.length ? boxAround([...boxes, ...roomAtSides(phase, place, t)]) : null;
}

/**
 * The room at the sides of a layout for what it holds there, `[x, y, w, h][]`: like that of a frame
 * or a box it is there from the start, but while the picture opens.
 */
function roomAtSides(phase, { node, box: [x, y, w, h, k] }, t) {
  const { pad } = node.naturalSize;
  const now = phase.opens ? stripsAt(node, [w, h, k], t) : pad;
  const [left, top] = [x + pad.left * k, y + pad.top * k];
  const [right, bottom] = [x + w - pad.right * k, y + h - pad.bottom * k];
  const [middleX, middleY] = [(left + right) / 2, (top + bottom) / 2];
  const strips = [
    now.top && [middleX, top - now.top * k, 0, now.top * k],
    now.bottom && [middleX, bottom, 0, now.bottom * k],
    now.left && [left - now.left * k, middleY, now.left * k, 0],
    now.right && [right, middleY, now.right * k, 0],
  ];
  return strips.filter(Boolean);
}

/** The strips round a thing in a box of this size for what is there at t. */
function stripsAt(node, [w, h, k], t) {
  const { pad } = node.naturalSize;
  const body = { w: w / k - pad.left - pad.right, h: h / k - pad.top - pad.bottom };
  return stripsRound(node, body, (track) => [track.target(t)]);
}

/** A layout without a frame that nobody has come into yet: there is nothing to see of it. */
const isEmptyGroup = ({ node, inside }) =>
  node.def.layout && !node.def.lanes && !inside.size && !framedHere(node);

/** What a thing will hold later, or how it will be called, has its room; nothing is there yet. */
function withoutRoomRound(node, [x, y, w, h, k], t) {
  const { pad } = node.naturalSize;
  const now = stripsAt(node, [w, h, k], t);
  const [left, top, right, bottom] = ['left', 'top', 'right', 'bottom'].map(
    (side) => Math.max(0, pad[side] - now[side]) * k,
  );
  return [x + left, y + top, w - left - right, h - top - bottom, k];
}

/** `kept`: also what has stood in it since the phase began. */
const isThere = (layout, node, phase, t, kept) =>
  kept
    ? phase.times.some((u) => u <= t + 1e-6 && layout.members.target(u).includes(node))
    : layout.members.target(t).includes(node);

const isFrame = ({ node }) => node.def.layout && framedHere(node);

/** Frames of one size, under each other or side by side, keep one size along this axis. */
function evenFrames(list, a) {
  const frames = list.filter((o) => isFrame(o.p));
  const even = frames.map((one) => {
    const like = frames.filter(
      (o) =>
        Math.abs(o.p.box[a] - one.p.box[a]) < 2 && Math.abs(o.p.box[a + 2] - one.p.box[a + 2]) < 2,
    );
    if (like.length < 2) return one.box;
    const low = Math.min(...like.map((o) => o.box[a]));
    const high = Math.max(...like.map((o) => o.box[a] + o.box[a + 2]));
    const box = [...one.box];
    box[a] = low;
    box[a + 2] = high - low;
    return box;
  });
  frames.forEach((one, i) => {
    one.box = even[i];
  });
}

/** A titled frame drawn round these boxes, no narrower than its title. */
function frameRound({ node, box: [x, y, w, h, k], inside }, boxes) {
  const room = boxAround([...inside.values()].map((p) => p.box));
  const held = boxes.length ? boxAround(boxes) : [room[0], room[1], 0, Math.min(room[3], 100 * k)];
  const size = PX[node.tracks.size.target()] ?? PX.m;
  const title = current.pen.measure(longestLabel(node), { size, weight: 600 });
  const least = Math.min(w, title * k + 80 * k);
  const left = x + held[0] - room[0];
  const right = Math.min(
    x + w,
    Math.max(x + w + held[0] + held[2] - room[0] - room[2], left + least),
  );
  const l = Math.max(x, Math.min(left, right - least));
  const top = y + held[1] - room[1];
  const low = y + h + held[1] + held[3] - room[1] - room[3];
  return [l, top, right - l, low - top, k];
}

const longestLabel = (node) =>
  node.tracks.label
    .values()
    .filter((x) => typeof x === 'string')
    .reduce((a, b) => (b.length > a.length ? b : a), '');

/**
 * A phase as it lies when nothing is shifted: the boxes at its `start` and `end`; `stretches` in
 * which the same things are there, and how far their middle is off; `spare`: how far it can be
 * shifted.
 */
function measurePhase(phase, k) {
  const root = placesUnshifted(phase, k);
  const start = seenAt(phase, root, phase.t);
  const end = seenAt(phase, root, Math.min(phase.end, current.t1) - 1e-4);
  const stretches = stretchesOf(phase, root);
  current.phase = phase;
  natural(phase.root, phase.t);
  return {
    t: phase.t,
    start,
    end,
    stretches,
    spare: spareRound(phase.opens ? stretches.map((s) => s.box) : boxesIn(root)),
  };
}

function seenAt(phase, root, t) {
  const out = new Map();
  const frames = new Map();
  visibleBox(phase, root, t, (n, _, b) => frames.set(n, b));
  const walk = ({ node: n, box, inside }) => {
    const holds = n.def.layout && !n.def.lanes;
    if (!holds || n.framedAt(t)) out.set(n, frames.get(n) ?? box);
    if (holds) for (const x of n.members.target(t)) if (inside.has(x)) walk(inside.get(x));
  };
  walk(root);
  return out;
}

function stretchesOf(phase, root) {
  const out = [];
  phase.times.forEach((from, j) => {
    const to = Math.min(phase.times[j + 1] ?? phase.end, current.film.duration);
    const box = to > from && visibleBox(phase, root, from);
    if (!box) return;
    const off = [box[0] + box[2] / 2 - 960, box[1] + box[3] / 2 - 540];
    out.push({ from, to, d: to - from, box, off });
  });
  return out;
}

function boxesIn(root) {
  const parts = allPlaces(root).filter(({ node: n }) => !n.def.layout || framedHere(n));
  return (parts.length ? parts : [root]).map(({ box }) => box);
}

function spareRound(boxes) {
  const whole = boxAround(boxes);
  return [0, 1].map((a) => {
    const more = a && current.links.length ? 0 : BEYOND;
    const [from, long] = a ? [FRAME.y, FRAME.h] : [FRAME.x, FRAME.w];
    return [
      Math.min(0, from - more - whole[a]),
      Math.max(0, from + long + more - whole[a] - whole[a + 2]),
    ];
  });
}

/**
 * `most`: how far off the middle a phase may stand; `room`: what it has made room for at its start;
 * `opens`: it holds only what the picture opens with.
 */
export function measurePhases(list, k) {
  const all = list.map((phase) => ({
    ...known(phase, scaleOf(phase, k)),
    room: current.rooms.find((room) => room.t === phase.t),
    most: OFF_MIDDLE,
  }));
  return all.map((phase, i) => {
    const next = all[i + 1]?.room;
    if (next?.opens) return { ...phase, opens: true, most: [0, 0] };
    const long = phase.stretches.reduce((n, s) => n + s.d, 0) > LATER.long;
    return long || next ? { ...phase, most: LATER.off } : phase;
  });
}

/** A phase between the same two moments is measured once for each picture and scale. */
function known(phase, k) {
  const { measured } = current;
  const key = `${phase.t} ${phase.end} ${k} ${phase.opens}`;
  if (!measured.has(key)) measured.set(key, measurePhase(phase, k));
  return measured.get(key);
}
