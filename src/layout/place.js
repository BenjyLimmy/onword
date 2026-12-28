// Gives everything its place, from the middle of the frame outwards.
import { clamp, setClock, travel } from '../time/index.js';
import { current, paceAt } from './current.js';
import { BESIDE_GAP } from './measures.js';
import { heldSize, kidsOf, leastSize, natural } from './natural.js';
import { placesIn } from './phases.js';

const nobody = () => {};

export function placePhase(phase, size, k, fn) {
  const { frame } = current;
  const w = Math.min(frame.w / k, size.max[0]);
  const h = Math.min(frame.h / k, size.max[1]);
  const [x, y] = phase.shift ?? [0, 0];
  const box = {
    x: frame.x + (frame.w - w * k) / 2 + x,
    y: frame.y + (frame.h - h * k) / 2 + y,
    w: w * k,
    h: h * k,
    k,
  };
  placeNode(phase.root, box, null, { t: phase.t, fn, shift: null, scaled: false });
}

/** After something has left, the rest closes up. */
const closeUp = (p) => travel(clamp((p - 0.25) / 0.75));

export const homeAt = (node, t) => node.homes.findLast((home) => home.t <= t + 1e-6);

/**
 * Gives a part its place inside its parent; `box` is in the px of the parent. `way.shift`: how far
 * a layout without a frame was moved under it. The layout jumps, unseen, and what stands in it
 * glides.
 */
function placeNode(node, box, parent, way) {
  const k = box.k ?? 1;
  const { pad } = node.naturalSize;
  const w = box.w / k - pad.left - pad.right;
  const h = box.h / k - pad.top - pad.bottom;
  if (current.trial) {
    tryPlace(node, box, w, h, way);
    return;
  }
  if (current.given) {
    trySize(node, box, w, h, way);
    return;
  }
  const { t, fn } = way;
  const slot = [box.x + pad.left * k, box.y + pad.top * k, w, h, k];
  const shift = writeSlot(node, slot, parent, way);
  for (const home of node.homes)
    if (
      home.parent === parent &&
      home.t > t &&
      home.t < current.phase.end &&
      !home.slot.keys.length
    )
      home.slot.key(home.t, 0, slot); // it went elsewhere and comes back to the same place
  if (current.phase.first === node && parent) stoodAlone(node, slot, parent, t);
  if (shift) leaveBehind(node, shift, t);
  fn(node);
  placeInside(node, w, h, { ...way, shift });
}

/** Only asking where it would be. */
function tryPlace(node, box, w, h, way) {
  const { trial } = current;
  const { at, k: up, inside } = trial;
  const k = box.k ?? 1;
  const [x, y] = [at[0] + box.x * up, at[1] + box.y * up];
  const place = { node, box: [x, y, box.w * up, box.h * up, up * k], inside: new Map() };
  inside.set(node, place);
  if (!node.def.layout) return;
  const { pad } = node.naturalSize;
  const from = [x + pad.left * k * up, y + pad.top * k * up];
  current.trial = { at: from, k: up * k, inside: place.inside };
  placeInside(node, w, h, { ...way, shift: null });
  current.trial = trial;
}

/** Only asking how large it would be. */
function trySize(node, box, w, h, way) {
  if (node.def.layout) {
    const scaled = way.scaled || node.tracks.folded?.target(way.t) > 0.5;
    placeInside(node, w, h, { ...way, shift: null, scaled });
  } else if (!way.scaled) {
    const k = box.k ?? 1;
    const key = `${node.id}|${node.naturalSize.cuts}`;
    const [a, b] = current.given.get(key) ?? [Infinity, Infinity];
    current.given.set(key, [Math.min(a, box.w / k), Math.min(b, box.h / k)]);
  }
}

/**
 * Writes down the place of a node from t on. Gives how far a layout jumped under what stands in it,
 * or null.
 */
function writeSlot(node, slot, parent, { t, shift }) {
  const home =
    node.homes.findLast((x) => x.parent === parent && x.t <= t + 0.8) ??
    node.homes.find((x) => x.parent === parent && x.t < current.phase.end);
  if (!home) return null;
  const old = home.slot.keys.length ? home.slot.target(t) : null;
  if (!old) {
    home.slot.key(t, 0, slot, current.film.closesUpAt.has(t) ? closeUp : travel);
    return null;
  }
  const seen = wasSeen(node, t);
  const from = seen && shift ? shifted(old, shift) : old;
  if (from === old && slot.every((v, i) => Math.abs(v - old[i]) <= 0.01)) return null;
  if (seen && isBareLayout(node, t)) {
    // a frame nobody sees has no way to go: its things have, each straight to its new place
    home.slot.key(t, 0, slot);
    const [x, y, , , k] = slot;
    return { x: (from[0] - x) / k, y: (from[1] - y) / k, k: from[4] / k };
  }
  if (from !== old) home.slot.key(t, 0, from);
  home.slot.key(t, seen ? paceAt(t) : 0, slot, current.film.closesUpAt.has(t) ? closeUp : travel);
  return null;
}

/** The place of a thing in its layout when that has jumped, so that nobody sees it. */
const shifted = ([x, y, w, h, k], by) => [x * by.k + by.x, y * by.k + by.y, w, h, k * by.k];

/** A layout of which nothing is drawn: no frame, nothing at its side, no line to it. */
const isBareLayout = (node, t) =>
  node.def.layout &&
  !node.framedAt(t) &&
  !node.framedAt(t - 1e-4) &&
  !node.def.lanes &&
  !node.extras.target(t).length &&
  !current.pointed.has(node);

/** Shown alone first, and wrapped in a row when company came: it stood there from the start. */
function stoodAlone(node, slot, parent, t) {
  const own = node.homes.find((x) => x.parent === null && x.t < current.phase.end);
  const up = parent.home.slot.target(t);
  if (!own || !up) return;
  const [x, y, w, h, k] = slot;
  const alone = [up[0] + x * up[4], up[1] + y * up[4], w, h, up[4] * k];
  own.slot.key(t, own.slot.keys.length ? paceAt(t) : 0, alone, travel);
}

/** What has left a layout stays where it was when the layout jumps. */
function leaveBehind(node, shift, t) {
  for (const x of node.ever) {
    if (placesIn(node).some((l) => l.includes(x))) continue;
    for (const old of x.homes) {
      if (old.parent !== node || !old.slot.keys.length) continue;
      old.slot.key(t, 0, shifted(old.slot.target(t), shift));
    }
  }
}

/** Gives all that stands in a node its place; `w`, `h`: the room of the node in its own px. */
function placeInside(node, w, h, way) {
  const { t, fn } = way;
  if (node.def.arrange) placeArranged(node, w, h, way);
  if (current.given || current.trial) return;
  for (const kid of node.members.target(t)) {
    if (kid.def.rect && kid.def.arrange) placeOwnKids(kid, t, fn);
    // it is the whole picture, whatever stands beside it, and what is in it has places of its own
    if (kid.def.scene) placeScene(kid, node, way);
  }
  const held = node.extras.target(t);
  if (held.length) placeBeside(node, held, w, h, t, fn);
}

function placeScene(scene, node, way) {
  natural(scene, way.t);
  placeNode(scene, { x: 0, y: 0, w: 0, h: 0 }, node, way);
}

/** The same when something in it changes at t. */
export const placeInsideAt = (node, w, h, t, fn) =>
  placeInside(node, w, h, { t, fn, shift: null, scaled: false });

const withSize = (n, box) => ({ w: n.w * (box.k ?? 1), h: n.h * (box.k ?? 1), ...box });

function placeArranged(node, w, h, way) {
  const { t } = way;
  const kids = kidsOf(node, t);
  setClock(t, true);
  const s = Object.assign(node.read(), { kids, w, h });
  let boxes = [];
  try {
    boxes = node.def.arrange.call(node, current.pen, s);
  } catch (error) {
    current.film.crash(error, node.site, node.title);
  }
  const placed = kids.map((n, i) => [n, boxes[i]]).filter(([, box]) => box);
  if (!current.given && !current.trial && node.def.layout && !node.framedAt(t)) {
    const rooms = placed.map(([n, box]) => [(n.all ?? [n]).map((o) => o.node), withSize(n, box)]);
    node.rooms ??= [];
    node.rooms.push({ t, boxes: rooms });
  }
  for (const [n, box] of placed) {
    if (!n.all) placeNode(n.node, withSize(n, box), node, way);
    else for (const one of n.all) placeNode(one.node, ownBox(one, box, node), node, way);
  }
}

/**
 * The box of one of several parts that stand in one place after the other, each with its own size.
 */
function ownBox(one, box, layout) {
  const k = box.k ?? 1;
  const w = clamp(box.w, 0, one.max[0] * k);
  const h = clamp(box.h, 0, one.max[1] * k);
  const own = { w: w < one.min[0] * k ? box.w : w, h };
  const lean = { start: 0, end: 1 }[layout.now.align] ?? 0.5;
  const [x, y] = [layout.def.name === 'col' ? lean : 0.5, layout.def.name === 'row' ? lean : 0.5];
  return { ...own, k, x: box.x + (box.w - own.w) * x, y: box.y + (box.h - own.h) * y };
}

/** A kid that says itself where it is still arranges what is in it. */
export function placeOwnKids(kid, t, fn = nobody) {
  if (t < current.t0 || t >= current.t1) return;
  const { w, h, pad } = natural(kid, t);
  placeInsideAt(kid, w - pad.left - pad.right, h - pad.top - pad.bottom, t, fn);
}

/** Puts what a node holds beside it: in the middle of its side, one after the other. */
export function placeBeside(node, held, w, h, t, fn = nobody) {
  for (const x of held.filter((one) => one.side === 'on')) {
    // as large as what it lies on, so that its edges fall together with those below
    const { pad } = natural(x, t);
    const [least, high] = leastSize(x, t);
    const box = {
      x: -pad.left,
      y: -pad.top,
      w: Math.max(w, least) + pad.left + pad.right,
      h: Math.max(h, high) + pad.top + pad.bottom,
    };
    placeNode(x, box, node, { t, fn, shift: null, scaled: false });
  }
  for (const side of ['bottom', 'top', 'left', 'right']) {
    const here = held.filter((x) => x.side === side).map((x) => heldSize(x, t));
    if (!here.length) continue;
    const flat = side === 'top' || side === 'bottom';
    const long = (n) => (flat ? n.w : n.h) + BESIDE_GAP;
    let at = -here.reduce((sum, n) => sum + long(n), -BESIDE_GAP) / 2;
    for (const own of here) {
      const box = { x: w / 2 + at, y: h / 2 + at, w: own.w, h: own.h, k: own.k };
      if (side === 'left') box.x = -BESIDE_GAP - own.w;
      if (side === 'right') box.x = w + BESIDE_GAP;
      if (side === 'top') box.y = -BESIDE_GAP - own.h;
      if (side === 'bottom') box.y = h + BESIDE_GAP;
      placeNode(own.n.node, box, node, { t, fn, shift: null, scaled: false });
      at += long(own);
    }
  }
}

export function wasSeen(node, t) {
  const before = t - 1e-4;
  for (let n = node; n; ) {
    const home = homeAt(n, before);
    if (!home || home.t > before || n.seen.at(before) < 0.02) return false;
    n = home.parent;
  }
  return true;
}
