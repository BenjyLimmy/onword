// What goes on into the next phase or picture stays where it stood.
import { clamp } from '../time/index.js';
import { LONG_S } from './measures.js';

/** How far one thing lies from another, from middle to middle; both are boxes [x, y, w, h]. */
export const offsetOf = (a, b) => [0, 1].map((i) => a[i] + a[i + 2] / 2 - b[i] - b[i + 2] / 2);

/**
 * How far each phase is shifted, so that as many things as possible stand where they stood before.
 * Phases are shifted together as long as each stays near the middle and in the frame. `shifts`:
 * null when all stand in the middle; `kept` of the `stay` things that go on into a picture keep
 * place and size.
 */
export function keepPlaces(plans) {
  const all = plans.flatMap((plan) => plan.phases);
  const ways = all.map((phase, i) => (i && !phase.room ? commonShift(all[i - 1], phase) : null));
  const { shifts, joined } = bestRuns(all, ways);
  const first = []; // the number of the first phase of each picture
  let n = 0;
  for (const plan of plans) {
    first.push(n);
    n += plan.phases.length;
  }

  const own = (plan, j) => plan.phases.map((_, m) => shifts[first[j] + m]);
  return {
    shifts: shifts.some((s) => Math.hypot(...s) > 0.5)
      ? new Map(plans.map((o, j) => [o.p, own(o, j)]))
      : null,
    kept: first.map((i) => (joined.has(i) ? ways[i].same : 0)),
    stay: first.map((i) => ways[i]?.all ?? 0),
  };
}

/** Cuts all phases into runs that are shifted together, so that most things keep their place. */
function bestRuns(all, ways) {
  // for the first n phases: how many things keep their place, and the last run
  const best = [{ gain: 0, from: null, shifts: null }];
  for (let n = 1; n <= all.length; n++) best.push(bestLastRun(all, ways, best, n));
  const shifts = [];
  const joined = new Set();
  for (let n = all.length; n > 0; n = best[n].from) {
    shifts.unshift(...best[n].shifts);
    for (let i = best[n].from + 1; i < n; i++) joined.add(i);
  }
  return { shifts, joined };
}

function bestLastRun(all, ways, best, n) {
  let top = null;
  let gain = 0;
  const run = []; // `at`: the shift of each of its phases, less that of the first
  for (let i = n - 1; i >= 0; i--) {
    run.unshift({ phase: all[i], at: [0, 0] });
    if (i < n - 1) {
      const way = ways[i + 1];
      if (!way) break;
      for (const r of run.slice(1)) r.at = [r.at[0] + way.by[0], r.at[1] + way.by[1]];
      gain += way.gain;
    }
    const shift = [0, 1].map((a) => bestShift(run, a));
    if (i < n - 1 && shift.includes(null)) break;
    if (!top || best[i].gain + gain > top.gain + 1e-6)
      top = {
        gain: best[i].gain + gain,
        from: i,
        shifts: run.map((r) => [r.at[0] + shift[0], r.at[1] + shift[1]]),
      };
  }
  return top;
}

/**
 * Between two phases: the shift that leaves most of what goes on where it was, and how many things
 * that are.
 */
export function commonShift(one, two) {
  const pairs = [...two.start]
    .filter(([n]) => one.end.has(n))
    .map(([n, b]) => {
      const a = one.end.get(n);
      return {
        by: offsetOf(a, b),
        same: Math.abs(a[2] - b[2]) < 2 && Math.abs(a[3] - b[3]) < 2,
      };
    });
  const near = pairs.map((x) =>
    pairs.filter((y) => Math.hypot(x.by[0] - y.by[0], x.by[1] - y.by[1]) < 1.5),
  );
  const most = near.reduce((a, b) => (b.length > a.length ? b : a), []);
  if (!most.length) return null;
  const same = most.filter((x) => x.same).length;
  return { by: most[0].by, same, all: pairs.length, gain: same + 0.2 * (most.length - same) };
}

/**
 * The shift along one axis at which a run of phases stands best over its time, or null when one of
 * them would stand too far off.
 */
export function bestShift(run, a) {
  const long = run.flatMap(({ phase, at }) =>
    phase.stretches
      .filter((s) => phase.opens || s.d >= LONG_S)
      .map((s) => ({ d: s.d, off: s.off[a] + at[a], most: phase.most[a] })),
  );
  let low = Math.max(...run.map(({ phase, at }) => phase.spare[a][0] - at[a]));
  let high = Math.min(...run.map(({ phase, at }) => phase.spare[a][1] - at[a]));
  if (low > high + 0.5) return null;
  const near = [
    Math.max(low, ...long.map((s) => -s.most - s.off)),
    Math.min(high, ...long.map((s) => s.most - s.off)),
  ];
  if (near[0] <= near[1] + 0.5) [low, high] = near;
  else if (run.length > 1) return null;
  if (low <= 0 && high >= 0 && !long.some((s) => Math.abs(s.off) > s.most / 2)) return 0;
  const mean = long.length
    ? -long.reduce((n, s) => n + s.off * s.d, 0) / long.reduce((n, s) => n + s.d, 0)
    : 0;
  return clamp(mean, low, Math.max(low, high));
}
