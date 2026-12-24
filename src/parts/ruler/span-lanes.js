// Which row every span of a ruler is in, and how far its words are pushed aside.
import { clamp } from '../../part/index.js';

/** Whether two spans ever lie over the same stretch at one moment, or their words do. */
const doMeet = (bars, others) =>
  bars.some((p, i) => {
    const q = others[Math.min(i, others.length - 1)];
    if (p.b - p.a <= 1 || q.b - q.a <= 1) return false;
    const onStretch = p.a < q.b - 0.5 && q.a < p.b - 0.5;
    const onWords = p.left < q.right + 10 && q.left < p.right + 10;
    return onStretch || onWords;
  });

/**
 * Spans that touch keep to one row: their words move apart, each still over
 * its own stretch. [[span, how far]], or null when that is impossible.
 */
function pushedApart(lane, w) {
  if (lane.length < 2 || lane.some(({ bars }) => bars.length > 1)) return null;
  const all = lane
    .map(({ node, bars: [{ a, b, left, right }] }) => {
      const half = (right - left) / 2;
      const middle = (left + right) / 2;
      return { node, a, b, half, middle, least: Math.max(a, half), most: Math.min(b, w - half) };
    })
    .sort((p, q) => p.a - q.a);
  const gapBefore = (i) => all[i - 1].half + all[i].half + 14;
  const hasNoRoom = all.some(
    ({ a, least, most }, i) => least > most || (i && a < all[i - 1].b - 0.5),
  );
  if (hasNoRoom) return null;
  // first each as far right as the one before it asks, then back from the right end
  all.forEach((words, i) => {
    words.at = Math.max(words.middle, i ? all[i - 1].at + gapBefore(i) : 0);
  });
  for (let i = all.length - 1; i >= 0; i--) {
    const words = all[i];
    const limit = i + 1 < all.length ? all[i + 1].at - gapBefore(i + 1) : Infinity;
    words.at = Math.min(words.at, words.most, limit);
    if (words.at < words.least) return null;
  }
  return all.map(({ node, at, middle }) => [node, at - middle]);
}

/**
 * For spans { node, words, ends: [[from px, to px] at every moment] } in the
 * order in which they start: `plan` is a Map of node to { lane, w, shift, room
 * }, `count` how many rows, `clash` the last two that could not share one.
 */
export function lanesOf(spans, w) {
  const lanes = [];
  const plan = new Map();
  let clash = null;
  for (const { node, words, ends } of spans) {
    const half = words / 2;
    const bars = ends.map(([a, end]) => {
      const b = Math.max(a, end);
      const middle = clamp((a + b) / 2, half, Math.max(half, w - half));
      return { a, b, left: middle - half, right: middle + half };
    });
    const isFree = (lane) =>
      lane.every((other) => !doMeet(bars, other.bars)) || pushedApart([...lane, { node, bars }], w);
    let nth = lanes.findIndex(isFree);
    if (nth < 0) {
      nth = lanes.length;
      if (nth) clash = [lanes[nth - 1].find((other) => doMeet(bars, other.bars)).node, node];
      lanes.push([]);
    }
    lanes[nth].push({ node, bars });
    const isFixed = bars.length > 1 || pushedApart(lanes[nth], w)?.some(([, by]) => by);
    const { a, b } = bars[0];
    // between which two places its words may move to keep clear of the stems of events
    const room = { from: a + half + 12, to: b - half - 12, middle: (a + b) / 2, half };
    plan.set(node, { lane: nth, w: words, shift: 0, room: isFixed ? null : room });
  }
  for (const lane of lanes) {
    for (const [node, by] of pushedApart(lane, w) ?? []) plan.get(node).shift = by;
  }
  return { plan, count: lanes.length, clash };
}

/** How far the words of a span move to stand between the stems; 0 when there is no such place. */
export function shiftBetween(stems, { from, to, middle, half }) {
  const isClear = (x) => stems.every((stem) => Math.abs(stem - x) > half + 10);
  const [spot = middle] = [middle, ...stems.flatMap((x) => [x - half - 14, x + half + 14])]
    .filter((x) => (x === middle || (x >= from && x <= to)) && isClear(x))
    .sort((p, q) => Math.abs(p - middle) - Math.abs(q - middle));
  return spot - middle;
}
