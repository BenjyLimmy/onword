// How things leave when a picture changes.
import { clamp, LAST, out, setClock, smooth } from '../time/index.js';
import { isTouching } from './homes.js';

/** Between the first and the last thing of a picture that leaves. */
const SWEEP_S = 0.4;
const WORTH_FULLNESS = 0.1;

const area = (r) => r.w * r.h * r.k * r.k;
const sumOf = (list) => list.reduce((n, r) => n + area(r), 0) || 1;

/**
 * An old picture goes from the left to the right, and the new one comes behind it: the frame is
 * never empty.
 */
export function sweepAway(film, { extent, onScreen }) {
  const seen = (node) => ({ ...onScreen(extent(node)) });
  for (const picture of film.pictures) {
    if (!picture.fading || film.still) continue;
    const { key, things } = picture.fading;
    setClock(picture.t - 0.001);
    const at = things.map((n) => {
      const r = seen(n);
      return r.k ? clamp((r.x + (r.w * r.k) / 2 - 300) / 1320) : 0;
    });
    if (Math.max(...at) - Math.min(...at) < 0.15) continue;
    const next = film.pictures.find((q) => q.t > picture.t + 1e-6)?.t ?? Infinity;
    const long = Math.min(SWEEP_S, Math.max(0, next - picture.t - 0.4));
    const old = things.map(seen);
    const come = film.entrances.filter((entrance) => entrance.t === picture.t && !entrance.held);
    setClock(picture.t + 1.5);
    const fresh = come.map((e) => seen(e.node)).filter((r) => r.k);
    const emptiest = (sweep) =>
      fullness(
        old,
        fresh,
        at.map((a) => a * sweep),
      );
    // what comes needs the places of all that goes: these go together
    if (fresh.length && emptiest(long) < emptiest(0) - WORTH_FULLNESS) continue;
    things.forEach((node, i) => {
      const t = picture.t + at[i] * long;
      node.seen.key(t, LAST.swap, 0);
      goneAt(node, t + LAST.swap, picture.t);
    });
    key.t = picture.t + long + LAST.swap;
    key.d = 0;
  }
}

function goneAt(node, end, t) {
  node.gone = end;
  for (const kid of node.members.target(t)) goneAt(kid, end, t);
}

/** How full the frame is at its emptiest; `goes`: when each old thing leaves. */
function fullness(old, fresh, goes) {
  const comes = fresh.map((r) => {
    const inPlace = old.map((o, i) => (isTouching(o, r) ? goes[i] : 0));
    return LAST.swap * 0.7 + Math.max(0, ...inPlace);
  });
  let low = 1;
  for (let u = 0; u < 1; u += 0.05) {
    const left = old.reduce(
      (n, o, i) => n + area(o) * (1 - smooth(clamp((u - goes[i]) / LAST.swap))),
      0,
    );
    const there = fresh.reduce(
      (n, r, i) => n + area(r) * out(clamp((u - comes[i]) / LAST.enter)),
      0,
    );
    low = Math.min(low, left / sumOf(old) + there / sumOf(fresh));
  }
  return low;
}

/** What leaves a layout whose other things all go the same way goes along with them. */
export function followNeighbours(film, { place }) {
  const where = (n, t) => {
    setClock(t);
    return { ...place(n) };
  };
  for (const picture of film.pictures) {
    if (!picture.left?.length || !picture.stay.length || !picture.k) continue;
    for (const [layout, movers] of moversByLayout(picture)) {
      const lost = picture.left.filter(
        (node) => node.home?.parent === layout && node.home.slot.keys.length,
      );
      if (!lost.length) continue;
      const ways = movers.map((y) => {
        const a = where(y, picture.t - 0.001);
        const b = where(y, picture.t + picture.d + 0.001);
        return [b.x - a.x, b.y - a.y, b.k / a.k];
      });
      if (!goTogether(ways)) continue;
      const [dx, dy] = ways[0];
      const up = where(layout, picture.t);
      for (const node of lost) {
        const { slot } = node.home;
        const [a, b, ...rest] = slot.target(picture.t);
        slot.key(picture.t, picture.d, [a + dx / up.k, b + dy / up.k, ...rest]);
      }
    }
  }
}

function moversByLayout(picture) {
  const from = new Map();
  for (const node of picture.stay) {
    const i = node.homes.findIndex((home) => home.t === picture.t && home.d);
    const layout = i > 0 ? node.homes[i - 1].parent : null;
    if (layout?.def.layout) from.set(layout, [...(from.get(layout) ?? []), node]);
  }
  return from;
}

/** Whether these ways [dx, dy, scale] are one, long enough to be seen. */
function goTogether(ways) {
  const [dx, dy, k] = ways[0];
  const other = ([x, y, scale]) =>
    Math.abs(x - dx) > 3 || Math.abs(y - dy) > 3 || Math.abs(scale - 1) > 0.01;
  return !(Math.hypot(dx, dy) < 2) && !ways.some(other) && !!k;
}
