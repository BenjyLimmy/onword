// How much room a part needs.
import { PX, rig } from '../part/index.js';
import { clock, setClock } from '../time/index.js';
import { captionScale, captionSide, heldScale } from './captions.js';
import { current, inPicture } from './current.js';
import { BESIDE_GAP, CAPTION } from './measures.js';
import { arrangedKids, placesIn } from './phases.js';

const BADGE = 60;
const LOOSE = 130;

const completeSize = (z) => ({
  w: z.w,
  h: z.h,
  min: z.min ?? [z.w, z.h],
  max: z.max ?? [z.w, z.h],
  ratio: z.ratio,
});

export const roomsOf = (list) =>
  list.map((phase) => {
    current.phase = phase;
    return natural(phase.root, phase.t);
  });

/** The room of the largest content a part reaches in this picture; a layout's room at time t. */
export function natural(node, t) {
  // a list that was split needs less room from then on
  const cuts = node.cuts?.filter((c) => c <= t).length ?? 0;
  if (!node.def.layout && isKnown(node.naturalSize, cuts)) return node.naturalSize;
  const own = sizeWithout(node, t, cuts);
  const z = asLargeAs(own, current.even?.get(node));
  const pad = stripsRound(node, z);
  const dw = pad.left + pad.right;
  const dh = pad.top + pad.bottom;
  node.naturalSize = {
    id: current.id,
    cuts,
    film: current.film,
    node,
    pad,
    w: Math.max(z.w, pad.wide) + dw,
    h: z.h + dh,
    min: [Math.max(z.min[0] + dw, pad.wide + dw, pad.across), Math.max(z.min[1] + dh, pad.high)],
    max: [Math.max(z.max[0], pad.wide) + dw, z.max[1] + dh],
    ratio: z.ratio,
    fixed: current.fixed,
    even: current.even,
  };
  const fix = !node.def.layout && current.fixed?.get(`${node.id}|${cuts}`);
  if (fix) Object.assign(node.naturalSize, { w: fix[0], h: fix[1], min: [...fix], max: [...fix] });
  return node.naturalSize;
}

const NO_ROOM = { w: 0, h: 0 };

/** Without what stands round it. */
function sizeWithout(node, t, cuts) {
  if (node.def.scene) return completeSize(NO_ROOM);
  return node.def.layout ? sizeAt(node, t) : largestAt(node, cuts);
}

const isKnown = (size, cuts) =>
  size?.id === current.id &&
  size.film === current.film &&
  size.cuts === cuts &&
  size.fixed === current.fixed &&
  size.even === current.even;

function asLargeAs(z, even) {
  if (!even) return z;
  const { w, h } = even;
  return {
    ...z,
    w: Math.max(z.w, w),
    h: Math.max(z.h, h),
    min: [Math.max(z.min[0], w), Math.max(z.min[1], h)],
    max: [Math.max(z.max[0], w), Math.max(z.max[1], h)],
  };
}

/** The largest room a part takes in this picture, or since it was last split. */
function largestAt(node, cuts) {
  const from = Math.max(current.t0, cuts ? node.cuts[cuts - 1] : 0);
  const key = `${current.t0} ${current.t1} ${from} ${current.film.forms ?? 0}`;
  // what holds nothing needs the same room in every pass
  const known = !node.ever.size && node.raw?.film === current.film && node.raw.key === key;
  if (known) return node.raw.z;
  let z = null;
  for (const at of new Set(momentsOf(node, from, node.cuts?.[cuts] ?? Infinity))) {
    const s = sizeAt(node, at);
    z = z ? larger(z, s) : s;
  }
  node.raw = { film: current.film, key, z };
  return z;
}

/**
 * When the room of a part may change: at each change of it, and often while something in it follows
 * a value.
 */
function momentsOf(node, from, to) {
  const times = [from, ...node.touched.filter((x) => inPicture(x) && x >= from && x < to)];
  const long = current.t1 - current.t0;
  if (node.names.some((name) => node.tracks[name].live))
    for (let i = 1, n = Math.min(80, long * 8); i < n; i++) times.push(current.t0 + (long * i) / n);
  return times;
}

const larger = (a, b) => ({
  w: Math.max(a.w, b.w),
  h: Math.max(a.h, b.h),
  min: b.min.map((v, i) => Math.max(v, a.min[i])),
  max: b.max.map((v, i) => Math.max(v, a.max[i])),
  ratio: b.ratio ?? a.ratio,
});

/**
 * The room of a part that follows a value; before the pictures are laid out, the most that it may
 * take.
 */
export function sizeOf(m) {
  if (m.naturalSize || !current) return m.naturalSize ?? { w: 260, h: 170 };
  const { t, settled } = clock;
  const z = natural(m, m.homes[0]?.t ?? current.t0);
  setClock(t, settled);
  return z;
}

function sizeAt(node, t) {
  if (!node.def.size) {
    // a piece that lets its part decide: elsewhere it keeps the size it had there
    const had = node.homes.findLast((home) => home.t <= t && home.slot.target())?.slot.target();
    return completeSize({ w: had?.[2] ?? LOOSE, h: had?.[3] ?? LOOSE });
  }
  const { deep } = current;
  if (!node.def.layout) current.deep = true;
  const kids = kidsOf(node, t);
  current.deep = deep;
  setClock(t, true);
  const s = node.read();
  s.kids = kids;
  current.pen.even = node.counted;
  try {
    return completeSize(node.def.size.call(node, current.pen, s));
  } catch (error) {
    current.film.crash(error, node.site, node.title);
    return completeSize({ w: 200, h: 100 });
  } finally {
    current.pen.even = false;
  }
}

/**
 * What a node arranges: a layout of the picture all that comes in this phase, anything else what it
 * holds at t.
 */
export const kidsOf = (node, t) =>
  node.def.layout && current.phase && !current.deep
    ? tenants(node, t)
    : arrangedKids(node, t).map((k) => natural(k, t));

function tenants(node, t) {
  return placesIn(node).map((list) => {
    const all = list.map((x) => natural(x, t));
    const [n] = all;
    if (all.length === 1) return n;
    const most = (f) => Math.max(...all.map(f));
    return {
      ...n,
      w: most((a) => a.w),
      h: most((a) => a.h),
      min: [most((a) => a.min[0]), most((a) => a.min[1])],
      max: [most((a) => a.max[0]), most((a) => a.max[1])],
      ratio: undefined,
      all,
    };
  });
}

const valuesInPicture = (track) => [
  track.target(current.t0),
  ...track.keys.filter((key) => inPicture(key.t)).map((key) => key.to),
];

/**
 * Room round a body of this size: its label above, a sign beside it, held things and braces at a
 * side. What stands there does not make the body larger: where it is longer than the side it has
 * its room beyond both ends. `wide`: the label, as wide as which the body is at least; `across`,
 * `high`: what is held above or below, and at the left or right.
 * `valuesOf`: what a track is in the time that counts; the whole picture if nothing else is said.
 */
export function stripsRound(node, body, valuesOf = valuesInPicture) {
  const pad = { top: 0, bottom: 0, left: 0, right: 0, wide: 0, across: 0, high: 0 };
  const side = captionSide(node);
  if (!node.def.ownLabel) {
    const size = PX.s * captionScale(node);
    const labels = valuesOf(node.tracks.label).filter(Boolean);
    pad.wide = Math.max(
      0,
      ...labels.map((s) => current.pen.measure(String(s), { size, weight: 500 })),
    );
    if (pad.wide) pad[side] = CAPTION.high * captionScale(node);
  }
  if (!node.def.framed && valuesOf(node.tracks.state).some((s) => ['ok', 'no', 'busy'].includes(s)))
    pad.right = BADGE;
  for (const list of valuesOf(node.extras)) {
    const { room, long } = heldRoom(list);
    pad.across = Math.max(pad.across, long.top, long.bottom);
    pad.high = Math.max(pad.high, long.left, long.right);
    for (const at in room) {
      const label = at === side && room[at] ? pad[at] : 0;
      pad[at] = Math.max(pad[at], room[at] + label);
    }
  }
  for (const x of valuesOf(node.extras).flat()) {
    // what lies on it stands over its edges where it is larger
    if (x.side !== 'on') continue;
    const least = leastSize(x, current.t0);
    pad.right = Math.max(pad.right, least[0] - Math.max(body.w, pad.wide));
    pad.bottom = Math.max(pad.bottom, least[1] - body.h);
  }
  const beyondX = (pad.across - Math.max(body.w, pad.wide)) / 2;
  const beyondY = (pad.high - body.h) / 2;
  for (const at of ['left', 'right']) pad[at] = Math.max(pad[at], beyondX);
  for (const at of ['top', 'bottom']) pad[at] = Math.max(pad[at], beyondY);
  return pad;
}

/** The least room for the content of a part, whatever room it was given in this picture. */
export function leastSize(node, t) {
  const { min, pad } = natural(node, t);
  return node.raw?.z.min ?? [min[0] - pad.left - pad.right, min[1] - pad.top - pad.bottom];
}

/** What held things take at each side, and how `long` those at one side are together. */
function heldRoom(list) {
  const room = { top: 0, bottom: 0, left: 0, right: 0 };
  const long = { ...room };
  for (const x of list) {
    if (x.side === 'on') continue;
    const n = heldSize(x, current.t0);
    const flat = x.side === 'top' || x.side === 'bottom';
    room[x.side] = Math.max(room[x.side], (flat ? n.h : n.w) + BESIDE_GAP);
    long[x.side] += (long[x.side] && BESIDE_GAP) + (flat ? n.w : n.h);
  }
  return { room, long };
}

/** The room beside its owner that a held or attached thing takes: its small form if it has one. */
export function heldSize(node, t) {
  const n = natural(node, t);
  const before = [clock.t, clock.settled];
  setClock(t, true);
  // for the words it has then
  const small = node.held && node.def.compact?.call(node, rig.film.pen(), node.read());
  setClock(...before);
  if (small) {
    const w = small.w + n.pad.left + n.pad.right;
    return { n, k: 1, w, h: small.h + n.pad.top + n.pad.bottom };
  }
  const k = heldScale(node);
  return { n, k, w: n.w * k, h: n.h * k };
}
