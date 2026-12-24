// Where a thing belongs at this moment, and how it gets there.
import { chainOf, parentAt } from '../part/index.js';
import { clamp, clock, mix, smooth, travel } from '../time/index.js';

export const NOWHERE = { x: 0, y: 0, w: 0, h: 0, k: 0 };

export function homeNow(node) {
  const { homes } = node;
  let i = homes.length - 1;
  while (i > 0 && homes[i].t > clock.t) i--;
  return i;
}

/** The thing and all it stands in at t. */
export const holdersAt = (node, t) => chainOf(node, (up) => parentAt(up, t + 1e-6));

export const homeParent = (node) => node.homes[homeNow(node)].parent;

export const inFlight = (node) => {
  const i = homeNow(node);
  return i > 0 && clock.t < node.homes[i].t + node.homes[i].d;
};

export const sliding = ({ keys }) =>
  keys.some((key) => key.d && clock.t > key.t && clock.t < key.t + key.d);

/** For a thing that goes along one axis after the other. */
export const twoAxes = (bend, u, p) =>
  bend ? [travel(clamp(u / 0.64)), travel(clamp((u - 0.36) / 0.64))] : [p, p];

export const slotMix = (a, b, p, key, u) => {
  if (!a || !b) return b;
  if (key.hop) return u < 0.5 ? a : b;
  const [first, then] = twoAxes(key.bend, u, p);
  const [x, y] = key.bend === 'y' ? [then, first] : [first, then];
  const shares = [x, y];
  return b.map((v, i) => mix(a[i], v, shares[i] ?? p));
};

export const blend = (from, to, x, y, p) => ({
  x: mix(from.x, to.x, x),
  y: mix(from.y, to.y, y),
  w: mix(from.w, to.w, p),
  h: mix(from.h, to.h, p),
  k: mix(from.k, to.k, p),
});

/**
 * From one list into another: straight out, over to the height of its place between the two, and
 * straight in. Gives how far the thing is across and down. `a` and `b` are the shares of the long
 * way at which it has come out and goes in.
 */
export function passing({ axis, a, b }, from, to, p) {
  const far = [Math.abs(to.x - from.x), Math.abs(to.y - from.y)];
  const [long, aside] = axis === 'x' ? far : far.toReversed();
  // further over than out and in: one pace along the whole way, or it would shoot over the gap
  const paced = aside > long;
  const [along, over] = paced ? onePace(long, aside, a, b, p) : [p, clamp((p - a) / (b - a))];
  return axis === 'x' ? [along, smooth(over)] : [smooth(over), along];
}

function onePace(long, aside, a, b, p) {
  const between = Math.hypot((b - a) * long, aside);
  const all = long * (1 - b + a) + between || 1;
  const gone = p * all;
  const over = clamp((gone - a * long) / (between || 1));
  if (gone < a * long) return [gone / long, over];
  return [over < 1 ? mix(a, b, over) : 1 - (all - gone) / (long || 1), over];
}

export const isTouching = (a, b) =>
  a.x < b.x + b.w * b.k + 6 &&
  b.x < a.x + a.w * a.k + 6 &&
  a.y < b.y + b.h * b.k + 6 &&
  b.y < a.y + a.h * a.k + 6;
