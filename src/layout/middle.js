// When a picture that stands off the middle for long glides back to it.
import { measurePhases } from './boxes.js';
import { current, inPicture } from './current.js';
import { bestShift, commonShift, offsetOf } from './keep.js';
import { LATER, LONG_S, OFF_MIDDLE } from './measures.js';

/**
 * What it costs to lay a picture out in these phases: how far things move, and what stands off the
 * middle for long.
 */
export function costOf(list, k) {
  const all = measurePhases(list, k);
  const wrong = [];
  let sum = 0;
  all.forEach((phase, i) => {
    phase.shift = [0, 1].map((a) => bestShift([{ phase, at: [0, 0] }], a));
    for (const s of phase.stretches) {
      if (s.d < LONG_S || (phase.room && s.to <= calmUntil(phase.room))) continue;
      const over = Math.max(
        ...[0, 1].map((a) => (Math.abs(s.off[a] + phase.shift[a]) - OFF_MIDDLE[a]) / OFF_MIDDLE[a]),
      );
      if (over <= 0.01) continue;
      wrong.push(s);
      sum += 300 * over * s.d;
    }
    if (i) for (const d of movesBetween(all[i - 1], phase)) if (d > 8) sum += 200 + d;
  });
  return { wrong, sum, all };
}

/**
 * A picture that has just made room stands where it will stay: until what it was made for is there;
 * after its opening, longer.
 */
const calmUntil = ({ until, opens }) => until + (opens ? LATER.long : 0) + 0.01;

function movesBetween(one, two) {
  const way = commonShift(one, two);
  const together = (a) =>
    bestShift(
      [
        { phase: one, at: [0, 0] },
        { phase: two, at: way.by },
      ],
      a,
    );
  const free = way && [0, 1].map(together).every((x) => x !== null);
  const by = [0, 1].map((x) => (free ? way.by[x] : two.shift[x] - one.shift[x]));
  return [...two.start]
    .filter(([n]) => one.end.has(n))
    .map(([n, b]) => {
      const off = offsetOf(one.end.get(n), b);
      return Math.hypot(off[0] - by[0], off[1] - by[1]);
    });
}

/**
 * Nothing moves for what comes or goes. Only where that would leave the picture on one side of the
 * frame for long does it glide, with a change.
 */
export function glideToMiddle(laid, k, again) {
  let { list, sizes } = laid;
  let best = costOf(list, k);
  for (let n = 0; n < 6 && best.wrong.length; n++) {
    const cuts = current.cuts ?? [];
    const least = bestGlide(best.wrong, list, k, again);
    if (!least || least.sum > best.sum - 1) return again();
    current.cuts = [...cuts, least.t];
    ({ list, sizes } = again());
    best = least;
  }
  return { list, sizes };
}

function bestGlide(wrong, list, k, again) {
  const { cuts } = current;
  const tried = [];
  for (const t of new Set(wrong.flatMap((s) => [s.from, s.to]))) {
    if (!inPicture(t) || list.some((phase) => phase.t === t)) continue;
    current.cuts = [...(cuts ?? []), t];
    tried.push({ t, ...costOf(again().list, k) });
    current.cuts = cuts;
  }
  return tried.sort((a, b) => a.sum - b.sum)[0];
}
