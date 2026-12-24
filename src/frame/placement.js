// Where a thing is on the stage, with all that is on its way.
import { STAGE } from '../draw/index.js';
import { CAPTION, captionScale, captionSide } from '../layout/index.js';
import { amount, clamp, clock, mix, travel } from '../time/index.js';
import { blend, homeNow, inFlight, NOWHERE, passing, slotMix, twoAxes } from './homes.js';
import { leaving } from './showing.js';

/**
 * A place is { x, y, w, h, k }: x, y and the scale k on the stage, w and h in the thing's own px.
 */
export function placement(view) {
  const { film, pen } = view;

  function place(node) {
    if (node.placedAtClock === clock.id) return node.placement;
    node.placedAtClock = clock.id;
    node.placement = view.docked(node, placeNow(node)) ?? NOWHERE;
    return node.placement;
  }

  function placeNow(node) {
    if (node.nodes) return around(node.nodes.map(extent));
    if (node.def.scene) return wholePicture(node.def.scene);
    if (!node.def.overlay) return travelled(node, homeNow(node));
    const k = scaleAt(leaving(node)?.t - 1e-6 || clock.t);
    return { x: 0, y: 0, w: 1920 / k, h: 1080 / k, k };
  }

  function travelled(node, i) {
    const home = node.homes[i];
    if (!home) return null;
    const here = within(node, home);
    if (i === 0 || clock.t >= home.t + home.d) return here;
    const from = travelled(node, i - 1);
    if (!from || !here) return from ?? here;
    const u = clamp((clock.t - home.t) / home.d);
    if (home.hop && !home.pass) return u < 0.5 ? from : here;
    const p = travel(u);
    if (home.pass) return blend(from, here, ...passing(home.pass, from, here, p), p);
    const [first, then] = twoAxes(home.bend, u, p);
    return home.bend === 'y'
      ? blend(from, here, then, first, p)
      : blend(from, here, first, then, p);
  }

  function within(node, { parent, slot }) {
    if (parent && node.def.rect) {
      const up = place(parent);
      const r = node.def.rect.call(node, pen, node.read(), live(parent));
      const k = r.k ?? 1;
      return { x: up.x + r.x * up.k, y: up.y + r.y * up.k, w: r.w / k, h: r.h / k, k: up.k * k };
    }
    const at = slot.at(clock.t, slotMix);
    if (!at) return null;
    if (!parent) return { x: at[0], y: at[1], w: at[2], h: at[3], k: at[4] };
    const up = place(parent);
    return { x: up.x + at[0] * up.k, y: up.y + at[1] * up.k, w: at[2], h: at[3], k: up.k * at[4] };
  }

  function scaleAt(t) {
    const { scales } = film;
    let i = scales.length - 1;
    while (i > 0 && scales[i].t > t) i--;
    if (i < 0) return 1;
    if (i === 0) return scales[0].k;
    return mix(scales[i - 1].k, scales[i].k, travel(clamp((t - scales[i].t) / scales[i].d)));
  }

  function live(node) {
    const s = node.read();
    if (node.liveAt === clock.id) return s;
    node.liveAt = clock.id;
    const p = place(node);
    s.w = p.w;
    s.h = p.h;
    s.k = p.k;
    const lift = node.def.card && s.lift !== undefined && liftOf(node);
    if (lift) s.lift = Math.max(s.lift, lift);
    // under one name of its own: a note has an `of` too, the machine it stands under
    node.insideOf ??= { of: (kid) => local(kid, node), outline: (kid) => outline(kid, node) };
    Object.assign(s, node.insideOf);
    node.def.live?.call(node, pen, s);
    return s;
  }

  /** A list with room for six items may hold two. */
  function extent(node) {
    const p = place(node);
    if (p === NOWHERE) return p;
    if (node.def.layout && !node.framed) return filled(node, p);
    if (!node.def.body) return p;
    const [x, y, w, h] = node.def.body.call(node, pen, live(node));
    return { x: p.x + x * p.k, y: p.y + y * p.k, w, h, k: p.k };
  }

  /** Where a kid (or any other thing) is, in the px of `node`, and how much of it is there. */
  function local(kid, node) {
    const a = extent(kid);
    const b = place(node);
    return {
      x: (a.x - b.x) / b.k,
      y: (a.y - b.y) / b.k,
      w: (a.w * a.k) / b.k,
      h: (a.h * a.k) / b.k,
      a: Math.min(1, view.presence(kid) / Math.max(view.presence(node), 0.01)),
    };
  }

  /** The same with its label and what it holds: where a line to it has to stop. */
  function outline(kid, node) {
    const r = local(kid, node);
    const { label } = kid.read();
    const own = place(node);
    const room = place(kid);
    const up = room.k / own.k;
    let [x, y, x1, y1] = [r.x, r.y, r.x + r.w, r.y + r.h];
    if (!kid.def.ownLabel && label) {
      const high = amount(label) * CAPTION.high * captionScale(kid) * up;
      if (captionSide(kid) === 'top') y -= high;
      else y1 += high;
    }
    for (const { at, a } of heldNow(kid)) {
      const left = (room.x - own.x) / own.k + at[0] * up;
      const top = (room.y - own.y) / own.k + at[1] * up;
      x = mix(x, Math.min(x, left), a);
      y = mix(y, Math.min(y, top), a);
      x1 = mix(x1, Math.max(x1, left + at[2] * at[4] * up), a);
      y1 = mix(y1, Math.max(y1, top + at[3] * at[4] * up), a);
    }
    return { x, y, w: x1 - x, h: y1 - y };
  }

  return { place, live, extent, local, outline };
}

/** A scene lies over the whole picture in its own size, whatever it stands in. */
function wholePicture({ w, h }) {
  return { x: (STAGE.w - w) / 2, y: (STAGE.h - h) / 2, w, h, k: 1 };
}

/** A card between two places is picked up: how high, from 0 to 1. */
function liftOf(node) {
  if (!inFlight(node)) return 0;
  const home = node.homes[homeNow(node)];
  if (home.parent?.def.layout) return 0;
  const u = (clock.t - home.t) / home.d;
  return clamp(Math.min(u, 1 - u) * 9);
}

function around(places) {
  const x = Math.min(...places.map((p) => p.x));
  const y = Math.min(...places.map((p) => p.y));
  const right = Math.max(...places.map((p) => p.x + p.w * p.k));
  const low = Math.max(...places.map((p) => p.y + p.h * p.k));
  const { k } = places.at(-1);
  return { x, y, w: (right - x) / k, h: (low - y) / k, k };
}

const arrivedAt = (home) => (home.d ? travel(clamp((clock.t - home.t) / home.d)) : 1);

/**
 * What a thing holds at its side, also what is just leaving: its slot, and how much of it is there.
 */
function heldNow(node) {
  if (!node.extras.keys.length && !node.extras.first.length) return [];
  return [...node.ever].flatMap((held) => {
    if (!held.side) return [];
    const home = held.homes[homeNow(held)];
    const at = home.parent === node && home.slot.at(clock.t, slotMix);
    return at ? [{ at, a: arrivedAt(home) * held.seen.at(clock.t) }] : [];
  });
}

/**
 * A row keeps room for what comes soon: only what is there counts for a brace over it or a line to
 * it.
 */
function filled(node, p) {
  const rooms = node.rooms?.findLast((r) => r.t <= clock.t + 1e-6)?.boxes;
  if (!rooms?.length) return p;
  const there = rooms.map(([kids]) => Math.max(...kids.map((kid) => standingIn(node, kid))));
  const most = Math.max(...there);
  if (most < 0.01 || there.every((a) => a > 0.999)) return p;
  const boxes = rooms.map(([, r]) => [r.x, r.y, r.x + r.w, r.y + r.h]);
  const first = boxes[there.indexOf(most)];
  const all = spanOf(first, boxes, () => 1);
  const now = spanOf(first, boxes, (i) => there[i] / most);
  const [l, t, r, b] = now.map((v, i) => v - all[i]);
  return { x: p.x + l * p.k, y: p.y + t * p.k, w: p.w + r - l, h: p.h + b - t, k: p.k };
}

function standingIn(layout, kid) {
  const home = kid.homes[homeNow(kid)];
  if (home?.parent !== layout || home.t > clock.t) return 0;
  return kid.seen.at(clock.t) * arrivedAt(home);
}

/** The most present first: a box that begins to leave must not change what the others count for. */
function spanOf(first, boxes, share) {
  const out = [...first];
  const order = boxes.map((_, i) => i).sort((i, j) => share(j) - share(i));
  for (const i of order) {
    const b = boxes[i];
    const a = share(i);
    out[0] = mix(out[0], Math.min(out[0], b[0]), a);
    out[1] = mix(out[1], Math.min(out[1], b[1]), a);
    out[2] = mix(out[2], Math.max(out[2], b[2]), a);
    out[3] = mix(out[3], Math.max(out[3], b[3]), a);
  }
  return out;
}
