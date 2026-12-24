// The heads of the lanes: the machines in their small form.

import { heldSize } from '../../layout/index.js';
import { rig } from '../../part/index.js';
import { clock, setClock } from '../../time/index.js';
import { HIGHEST_HEAD_PX } from './measures.js';

/** For `holds` of what is said between the machines. */
export const HOLD_AT_HEAD = 'let the machine hold it that has it: browser.hold(part)';

/** { heads, headsEnd }: the size of every head and the scale `k` it is drawn with, its `side`, the width it needs with its label; and how far down they reach. Boxes are equally high. */
export function measureHeads(node, kids, sequences) {
  const heads = node.actors.map((actor) =>
    measureHead(
      kids.find((kid) => kid.node === actor),
      sequences,
    ),
  );
  const boxes = heads.filter((head) => head.isCompact);
  const high = Math.max(0, ...boxes.map((head) => head.h));
  for (const box of boxes) box.h = high;
  const headsEnd = Math.max(...heads.map((head) => head.h + head.pad.top * head.k));
  return { heads, headsEnd };
}

/** Its own small form, or the whole part made smaller. */
function measureHead({ node, pad, w, h }, sequences) {
  if (node.def.compact) {
    const small = largestCompact(node, sequences);
    return { ...small, isCompact: true, k: 1, pad, side: Math.max(small.w, pad.wide, pad.across) };
  }
  const most = pad.top ? HIGHEST_HEAD_PX + 70 : HIGHEST_HEAD_PX; // its label must stay readable
  const k = Math.min(1, most / h);
  return {
    w: (w - pad.left - pad.right) * k,
    h: (h - pad.top - pad.bottom) * k,
    k,
    pad,
    side: Math.max(w * k, pad.wide, pad.across),
  };
}

/** For the largest content it has in any of these sequences. */
function largestCompact(node, sequences) {
  const { t } = clock;
  const largest = { w: 0, h: 0 };
  const changes = node.names.flatMap((name) => node.tracks[name].keys.map((key) => key.t));
  node.homes.forEach((home, i) => {
    if (!sequences.includes(home.parent)) return;
    const end = node.homes[i + 1]?.t ?? Infinity;
    for (const at of [home.t, ...changes.filter((c) => c > home.t && c < end)]) {
      setClock(at, true);
      const { w, h } = node.def.compact.call(node, rig.film.pen(), node.read());
      largest.w = Math.max(largest.w, w);
      largest.h = Math.max(largest.h, h);
    }
  });
  setClock(t, true);
  return largest;
}

/** The room for what the heads ever hold: it hangs under them. */
export function heldHeight(actors) {
  const held = actors
    .flatMap((actor) => actor.extras.keys.flatMap((key) => key.to))
    .filter((extra) => extra.held && extra.side === 'bottom');
  return Math.max(0, ...held.map((extra) => heldSize(extra, clock.t).h + 18));
}
