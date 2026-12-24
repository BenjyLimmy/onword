// Px per unit: every state of the drawing, and the scale at which all of them fit.
import { sizeOf } from '../../layout/index.js';
import { LAST, rig } from '../../part/index.js';
import { clock, setClock } from '../../time/index.js';
import { words } from './kinds.js';
import { side, wordsAtSide } from './side.js';

/** A shift of the middle by less than this share of the picture moves nothing. */
const STILL_SHARE = 0.07;
/** So much of the margin of the frame may be used by something on its way. */
const EDGE_ON_WAY_PX = 72;
const MOST_PX_PER_UNIT = 4000;

const within = (node) => [...node.kids, ...node.extras.target()];
const isThere = (node) =>
  node.homes.length && node.seen.target(clock.t) > 0 && !(node.homes[0].t > clock.t);

/** A box of w x h px round a middle that lies (dx, dy) px beside a point in units. */
const pxBoxAt = ([x, y], { w, h, dx = 0, dy = 0 }) => ({
  x0: x,
  x1: x,
  y0: y,
  y1: y,
  l: dx - w / 2,
  r: dx + w / 2,
  t: dy - h / 2,
  b: dy + h / 2,
});

/**
 * What a thing on the board takes up now, as boxes with
 * x0 y0 x1 y1 in units and l t r b in px beyond them.
 */
function boxesOf(node, pen) {
  if (!node.geometry) {
    // a place counts for what stands there and for what is held there
    if (!within(node).some(isThere)) return [];
    const { x, y } = node.read();
    const { w, h, pad } = sizeOf(node);
    const [dx, dy] = [(pad.right - pad.left) / 2, (pad.bottom - pad.top) / 2];
    return [pxBoxAt([x, y], { w, h, dx, dy })];
  }
  const geometry = node.geometry();
  const boxes = [];
  if (Number.isFinite(geometry.box.x0) && node.def !== words.def) {
    boxes.push({ ...geometry.box, l: 0, t: 0, r: 0, b: 0 });
  }
  for (const kid of node.ever) {
    if (kid.def !== side.def || !isThere(kid)) continue;
    const s = kid.read();
    const found = node.sideOf(s.key, geometry);
    const size = wordsAtSide(pen, s, found);
    if (size.w && (found.seen ?? 1)) boxes.push(pxBoxAt(found.at, size));
  }
  return boxes;
}

/**
 * When something on the board changes, with the longest
 * time a change at that moment takes: [[t, d], ...].
 */
function changesOf(nodes) {
  const changes = new Map();
  const note = (t, d) => changes.set(t, Math.max(changes.get(t) ?? 0, d || 0));
  for (const node of nodes.flatMap((x) => [x, ...x.ever])) {
    for (const name of node.names) {
      for (const key of node.tracks[name].keys) note(key.t, key.d);
    }
    for (const key of node.seen.keys) note(key.t, 0);
  }
  return [...changes].sort((a, b) => a[0] - b[0]);
}

/**
 * The box round everything in a state, in px from the
 * middle of the units; null when nothing is there.
 */
function pxBounds(boxes, unit) {
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const box of boxes) {
    bounds[0] = Math.min(bounds[0], box.x0 * unit + box.l);
    bounds[1] = Math.min(bounds[1], -box.y1 * unit + box.t);
    bounds[2] = Math.max(bounds[2], box.x1 * unit + box.r);
    bounds[3] = Math.max(bounds[3], -box.y0 * unit + box.b);
  }
  return bounds[0] === Infinity ? null : bounds;
}

/**
 * At this scale: the middle of the picture through the film, and the room all states need round it.
 */
function layoutAt(unit, states, w, h) {
  const centres = [];
  const half = [1, 1];
  let centre = null;
  for (const state of states) {
    const bounds = pxBounds(state.items, unit);
    if (!bounds) continue;
    const middle = [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2];
    const isFar =
      !centre ||
      Math.abs(middle[0] - centre[0]) > STILL_SHARE * w ||
      Math.abs(middle[1] - centre[1]) > STILL_SHARE * h;
    if (isFar && !state.passing) {
      centre = middle;
      centres.push({ t: state.t, d: state.d ? Math.max(LAST.far, state.d) : LAST.move, c: centre });
    }
    // on the way the middle is on its way too
    const from = state.passing ? (centres.at(-2)?.c ?? centre) : centre;
    const spare = state.passing ? -EDGE_ON_WAY_PX : 0;
    for (const i of [0, 1]) {
      const reach = (c) => Math.max(bounds[i + 2] - c[i], c[i] - bounds[i]);
      half[i] = Math.max(half[i], spare + Math.min(reach(centre), reach(from)));
    }
  }
  return { U: unit, centres, w: 2 * half[0] + 12, h: 2 * half[1] + 12 };
}

export const scaleVerbs = {};

/** Every state it reaches: what is there then, in units and px, and when it begins. */
function scaleStates(board, pen) {
  const { film } = rig;
  const nodes = board.pieces;
  const look = () => nodes.filter(isThere).flatMap((node) => boxesOf(node, pen));
  const isWholeFilm = clock.t !== Infinity;
  if (!isWholeFilm) return [{ t: 0, d: 0, items: look() }];
  if (board.statesFilm === film) return board.stateList;
  const { t: now, settled } = clock;
  const first = Math.min(...nodes.map((node) => (node.shown === Infinity ? 0 : node.shown)));
  const from = Math.max(0, Math.min(first, film?.duration ?? Infinity));
  const changes = changesOf(nodes).filter(([t]) => t > from + 1e-6);
  const list = [];
  try {
    setClock(from, true);
    list.push({ t: from, d: 0, items: look() });
    changes.forEach(([t, d], i) => {
      const next = changes[i + 1];
      if (next && next[0] - t < 0.05) {
        next[1] = Math.max(next[1], d);
        return;
      }
      setClock(t + 1e-4, true);
      list.push({ t, d, items: look() });
      if (d <= 0.5) return;
      for (const share of [0.25, 0.5, 0.75]) {
        setClock(t + d * share);
        list.push({ t: t + d * share, passing: true, items: look() });
      }
    });
  } finally {
    setClock(now, settled);
  }
  board.statesFilm = film;
  board.scales = new Map();
  board.stateList = list;
  return list;
}

/**
 * The largest scale at which all of it fits in w x h, and where its middle lies at every moment.
 */
export function scaleFor(board, w, h, pen) {
  const states = scaleStates(board, pen);
  const key = `${Math.round(w)}|${Math.round(h)}`;
  const isWholeFilm = clock.t !== Infinity;
  if (isWholeFilm && board.scales.has(key)) return board.scales.get(key);
  let low = 1;
  let high = MOST_PX_PER_UNIT;
  for (let i = 0; i < 40; i++) {
    const unit = Math.sqrt(low * high);
    const layout = layoutAt(unit, states, w, h);
    if (layout.w <= w && layout.h <= h) {
      low = unit;
    } else {
      high = unit;
    }
  }
  const best = layoutAt(low, states, w, h);
  if (isWholeFilm) board.scales.set(key, best);
  return best;
}
