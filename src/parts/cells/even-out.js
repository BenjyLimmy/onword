// How the cells of a film get one size at each moment, and when that size changes.
import { LAST, smooth } from '../../part/index.js';
import { blockOf } from './block.js';
import { homeAt, rootShownAt, rootsOf } from './size.js';

/** Every moment at which a size may change. */
function timesOf(all, pictures) {
  const slotTimes = (node) => node.homes.flatMap((home) => home.slot.keys.map((key) => key.t));
  const times = all.flatMap((node) => [
    ...node.homes.map((home) => home.t),
    ...slotTimes(node),
    ...node.seen.keys.map((key) => key.t),
    ...[...node.ever].flatMap(slotTimes),
  ]);
  const unique = new Set([...times, ...pictures.map((picture) => picture.t)]);
  return [...unique].sort((a, b) => a - b);
}

/** Those of `all` that are seen in the picture of that moment. */
function seenAt(all, pictures, t) {
  const picture = pictures.find((x, i) => x.t <= t && (pictures[i + 1]?.t ?? Infinity) > t);
  if (!picture) return [];
  const roots = rootsOf(picture);
  return all.filter(
    (node) =>
      node.seen.target(t) > 0 &&
      roots.includes(rootShownAt(node, t)) &&
      homeAt(node, t).slot.target(t) &&
      node.members.target(t).length,
  );
}

/** A place [x, y, w, h, ...] drawn in towards a middle until its cell is no wider than `one`. */
function drawnIn([x, y, w, h, ...rest], one, [middleX, middleY]) {
  const share = Math.min(1, one / w);
  return [
    middleX + (x - middleX) * share,
    middleY + (y - middleY) * share,
    w * share,
    h * share,
    ...rest,
  ];
}

/** Rewrites the places of all its cells, so that they follow these sizes [{ t, d, one }]. */
function fitPlaces(node, sizes) {
  const sizeAt = (t) => sizes.findLast((size) => size.t <= t + 1e-6)?.one ?? Infinity;
  const middleAt = (t) => {
    const [, , w, h] = homeAt(node, t)?.slot.target(t) ?? node.homes[0].slot.target(t);
    return [w / 2, h / 2];
  };
  const fit = (to, t) => drawnIn(to, sizeAt(t), middleAt(t));
  const ownSlots = [...node.ever].flatMap((kid) =>
    kid.homes.filter((home) => home.parent === node && home.slot.keys.length),
  );
  for (const { slot } of ownSlots) {
    const { keys } = slot;
    const before = keys.map((key) => ({ ...key }));
    for (const key of keys) key.to = fit(key.to, key.t);
    for (const { t, d } of sizes) {
      if (t <= before[0].t || before.some((key) => Math.abs(key.t - t) < 1e-6)) continue;
      const last = before.findLast((key) => key.t < t);
      const at = keys.findLastIndex((key) => key.t < t) + 1;
      keys.splice(at, 0, { ...last, t, d, to: fit(last.to, t), ease: smooth });
    }
  }
}

/**
 * Once all have their places: those that are seen together
 * get the size of the smallest, and grow and shrink together.
 */
export function evenOut(film, setClock, all) {
  const { pictures } = film;
  if (all.length < 2) return;
  const sizes = new Map(all.map((node) => [node, []]));
  for (const t of timesOf(all, pictures)) {
    const here = seenAt(all, pictures, t);
    setClock(t, true);
    const own = here.map((node) => {
      const [, , w, h, zoom = 1] = homeAt(node, t).slot.target(t);
      const { one } = blockOf(node, { ...node.read(), w, h }, node.members.target(t));
      return { node, zoom, one: one * zoom };
    });
    const least = Math.min(...own.map(({ one }) => one));
    for (const { node, zoom } of own) {
      const list = sizes.get(node);
      const one = least / zoom;
      if (Math.abs((list.at(-1)?.one ?? -1) - one) <= 0.01) continue;
      const changes = list.length && node.seen.target(t - 1e-3) > 0;
      list.push({ t, d: changes ? LAST.move : 0, one });
    }
  }
  for (const node of all) {
    fitPlaces(node, sizes.get(node));
    node.sizeChanges = sizes.get(node);
  }
}
