// The label over a part, or under it.
import { chainOf, PX } from '../part/index.js';

/**
 * The label stands over a part, or under it when lines come from above and none from below. It
 * stays there all through the film.
 */
export const captionSide = (node) => (node.below ? 'bottom' : 'top');

export function chooseCaptionSides(film) {
  const from = new Map(); // [lines from above, lines from below]
  const links = film.overlays.filter((node) => node.def.room && node.homes.length);
  for (const picture of film.pictures) {
    if (!picture.root) continue;
    for (const { ends } of links)
      for (let i = 1; i < ends.length; i++) {
        countLine(from, picture, ends[i - 1], ends[i]);
        countLine(from, picture, ends[i], ends[i - 1]);
      }
  }
  for (const [node, { above, below }] of from)
    node.below = above > 0 && !below && !node.extras.keys.length;
}

/** Only lines within one column count. */
function countLine(from, picture, one, other) {
  const { whole } = one;
  if (whole.def.ownLabel || !whole.tracks.label.target(Infinity) || whole === other.whole) return;
  const [a, b] = [holders(whole, picture), holders(other.whole, picture)];
  const common = a.find((n) => b.includes(n));
  if (common?.def.name !== 'col') return;
  const list = [...common.ever];
  const [m, n] = [a, b].map((chain) => list.indexOf(chain[chain.indexOf(common) - 1]));
  const sum = from.get(whole) ?? { above: 0, below: 0 };
  sum[m > n ? 'above' : 'below']++;
  from.set(whole, sum);
}

function holders(node, { next = Infinity }) {
  const isIn = (home) => home.parent && home.t < next;
  return chainOf(node, (up) => up.homes.findLast(isIn)?.parent);
}

export const heldScale = (node) => (node.held ? PX.s / (PX[node.tracks.size.target()] ?? PX.m) : 1);

/** The label of a held thing keeps the smallest size that can be read. */
export const captionScale = (x) => 1 / heldScale(x);
