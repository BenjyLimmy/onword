// How far a thing has come in, or gone out.
import { clamp, clock, LAST, smooth } from '../time/index.js';
import { homeNow } from './homes.js';

const OUT_SHARE = 0.42;

export const envelope = (t, a, b) =>
  smooth(clamp((t - a) / LAST.state)) * (1 - smooth(clamp((t - b) / LAST.state)));

export const leaving = (node) => {
  const { keys } = node.seen;
  let i = keys.length;
  while (i-- && keys[i].t > clock.t);
  return i > 0 && keys[i].to === 0 && keys[i - 1].to > 0 ? keys[i] : null;
};

/**
 * How far a thing has come in. What leaves goes pale as it stands: a line does not run back, a
 * brace does not close. Only a message grows and shrinks.
 */
export const entered = (node) => {
  const key = leaving(node);
  if (key?.d && node.def.carrier) return node.seen.at(clock.t);
  return node.seen.at(key ? key.t - 1e-6 : clock.t);
};

export const shown = (node, seen) => {
  if (node.def.enter !== 'draw') return seen;
  const from = leaving(node) && !node.def.carrier ? entered(node) : 0;
  return from ? Math.min(1, seen / from) * Math.min(1, from * 4) : Math.min(1, seen * 4);
};

/**
 * Of a thing that goes out in one place and comes in another: how much of it there is on the way.
 */
export function veil(node) {
  if (!node.isHopping) return 1;
  const home = node.homes[homeNow(node)];
  const key = home.slot.keys[home.slot.indexBegun(clock.t)];
  const goes = home.hop && clock.t < home.t + home.d;
  if (!goes && !key?.hop) return 1;
  const way = goes ? home : key;
  const u = (clock.t - way.t) / way.d;
  return u < 0.5
    ? 1 - smooth(clamp(u / OUT_SHARE))
    : smooth(clamp((u - 1 + OUT_SHARE) / OUT_SHARE));
}

/**
 * The entrance of a thing that was still to come, or not over, at `since`, for as long as it goes
 * on.
 */
export function comingIn(node, since, t = clock.t) {
  const { keys } = node.seen;
  const i = keys.findIndex((key) => key.to > 0 && key.t + key.d > since + 1e-6);
  const k = keys[i];
  if (!k || t >= k.t + k.d || (i ? keys[i - 1].to : node.seen.first) > 0) return null;
  return keys.slice(0, i).some((x) => x.t > since + 1e-6 && x.to > 0) ? null : k;
}
