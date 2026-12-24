// The outline of a circle, whole or in slices, and on its way from one form to the next.
import { clamp, mix, smooth } from '../../time/index.js';

const eased = (p, from = 0, to = 1) => smooth(clamp((p - from) / (to - from)));

/** Points on an arc, close enough together to look round. */
export function arcPoints(r, from, to) {
  const steps = Math.max(2, Math.ceil(Math.abs(to - from) / 0.04));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / steps;
    return [r * Math.cos(angle), r * Math.sin(angle)];
  });
}

/** Half a circle is drawn as at least so many thin slices, whatever it is cut into. */
const LEAST_SLICES = 64;
/** Between the two halves when they lie open, in radii. */
const HALVES_GAP = 0.05;

/**
 * Half a circle as a chain of thin slices that never tears. It bends from standing in
 * `before` pieces to standing in `after` pieces: one piece is the half circle, `count` pieces
 * stand all upright beside each other. { rim, tips }, its lowest point at 0, its middle at 0.
 */
function sliceChain(before, after, bent, count, r) {
  const angle = Math.PI / count;
  const chord = 2 * r * Math.sin(angle / 2);
  const depth = r * Math.cos(angle / 2);
  const tilt = (i, pieces) => {
    const perPiece = count / pieces;
    return ((i % perPiece) + 0.5 - perPiece / 2) * angle;
  };
  const rim = [[0, 0]];
  const tips = [];
  for (let i = 0; i < count; i++) {
    const turn = mix(tilt(i, before), tilt(i, after), bent);
    const [x, y] = rim[i];
    const next = [x + chord * Math.cos(turn), y - chord * Math.sin(turn)];
    rim.push(next);
    tips.push([
      (x + next[0]) / 2 - depth * Math.sin(turn),
      (y + next[1]) / 2 - depth * Math.cos(turn),
    ]);
  }
  const lowest = Math.min(...rim.map(([, y]) => y), ...tips.map(([, y]) => y));
  const width = rim[count][0];
  const put = ([x, y]) => [x - width / 2, y - lowest];
  return { rim: rim.map(put), tips: tips.map(put) };
}

/** How far the two halves are pushed into each other, 0 to 1. */
function shutShare(from, to, p, bends) {
  if (bends) {
    const before = from.shut ? 1 - eased(p, 0, 0.28) : 0;
    const after = to.shut ? eased(p, 0.68, 1) : 0;
    return Math.max(before, after);
  }
  if (from.shut) return to.shut ? 1 : 1 - eased(p);
  return to.shut ? eased(p) : 0;
}

/** When, on the way between two forms, the slices bend: [from, to] of 0 to 1. */
function bendingSpan(from, to, bends, isFirstCut) {
  const untilDrawn = isFirstCut && bends ? 0.35 : 0;
  return [from.shut ? 0.22 : untilDrawn, to.shut && bends ? 0.7 : 1];
}

/**
 * A cut circle a share p of the way between two forms. A form is { n: slices,
 * open: [upper, lower], shut: pushed into each other }. What is pushed together
 * comes apart before its slices change, and goes together again when they have.
 */
export function circleForm(from, to, p, r) {
  const isFirstCut = !from.n && to.n > 0;
  const halfBends = [0, 1].map(
    (i) => from.open[i] !== to.open[i] || (from.open[i] && from.n !== to.n),
  );
  const bends = halfBends.some(Boolean);
  const [start, end] = bendingSpan(from, to, bends, isFirstCut);
  const done = p >= 1 ? 1 : 0;
  const bent = bends ? eased(p, start, end) : done;
  const shut = shutShare(from, to, p, bends);

  const n = to.n || 2;
  const pieces = Math.max(1, n / 2);
  const count = pieces * Math.ceil(LEAST_SLICES / pieces);
  const slices = Math.max(1, mix((from.n || n) / 2, pieces, bent));
  const aside = ((r * Math.sin(Math.PI / (2 * slices))) / 2) * shut;
  const open = [0, 1].map((i) => mix(+from.open[i], +to.open[i], halfBends[i] ? bent : done));
  const halves = [0, 1].map((i) => {
    const half = sliceChain(from.open[i] ? from.n / 2 : 1, to.open[i] ? pieces : 1, bent, count, r);
    const base = mix(HALVES_GAP * r * open[i], (-r / 2) * Math.cos(Math.PI / (2 * slices)), shut);
    const way = i ? -1 : 1;
    const put = ([x, y]) => [x + aside * way * -1, way * (y + base)];
    return { rim: half.rim.map(put), tips: half.tips.map(put) };
  });

  const isCutAgain = from.n && to.n !== from.n;
  const drawnOnce = from.n ? 1 : 0;
  const lines = isFirstCut ? eased(p, 0, bends ? 0.35 : 1) : drawnOnce;
  const freshLines = bends ? clamp(eased(p, start, start + 0.16)) : eased(p);
  const fresh = isCutAgain ? freshLines : 1;
  // many lines close together get lighter, or they are a grey field
  const crowded = Math.max(0, Math.log2(mix(Math.max(8, from.n || n), n, bent) / 16));
  return {
    halves,
    T: count,
    pieces,
    /** Every so many thin slices there was a line before; those between are `fresh`, 0 to 1. */
    before: isCutAgain ? count / (from.n / 2) : 1,
    fresh,
    lines,
    open,
    shut,
    n,
    seen: fresh >= 0.5 && lines > 0.5 ? to.n : from.n,
    strong: Math.max(0.16, 1 - 0.3 * crowded),
    width: Math.max(1.5, 3 - 0.5 * crowded),
    tinted: from.n ? 1 : lines,
  };
}

/** Round both halves once they are pushed into each other: along one rim, and back along the other. */
export function laidOutline({ halves }) {
  const [there, back] = halves.map(({ rim }) => rim);
  const end = there.at(-1);
  const farFrom = ([x, y]) => Math.hypot(x - end[0], y - end[1]);
  return [...there, ...(farFrom(back[0]) < farFrom(back.at(-1)) ? back : back.toReversed())];
}
