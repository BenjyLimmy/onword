// When a picture that stands off the middle for long glides back to it.
import { clamp, LAST, TRAVEL } from '../time/index.js';
import { measurePhases } from './boxes.js';
import { current, inPicture } from './current.js';
import { bestShift, commonShift, offsetOf } from './keep.js';
import { LATER, LONG_S, OFF_MIDDLE } from './measures.js';

/**
 * What it costs to lay a picture out in these phases: how far things move, and what stands off the
 * middle for long.
 */
function costOf(list, k) {
  const all = measurePhases(list, k);
  const wrong = [];
  let sum = 0;
  all.forEach((phase, i) => {
    phase.shift = [0, 1].map((a) => bestShift([{ phase, at: [0, 0] }], a));
    for (const s of phase.stretches) {
      if (s.d < LONG_S || (phase.apart && s.to <= current.late.until + 0.01)) continue;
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

/**
 * Room for what comes much later is made late, in one move, where keeping it from the start would
 * hold the picture off the middle for long.
 */
export function makeRoomLate(film, laid, k, again) {
  current.late = null;
  if (film.still) return laid;
  const { all } = costOf(laid.list, k);
  const off = secondsOff(all);
  if (!off) return laid;
  let best = null;
  for (const { phase, stretch } of growths(all)) {
    const rest = silenceBefore(film, stretch.from);
    if (rest.t - phase.t < LATER.long) continue;
    current.late = rest;
    const here = costOf(again().list, k).all;
    const ways = waysAt(here);
    const won = off - secondsOff(here);
    const moved = ways.filter((d) => d > 8).length;
    if (won <= (best?.won ?? Math.max(LATER.long, moved))) continue;
    const far = Math.max(0, ...ways);
    const want = clamp((far * TRAVEL.peak) / LATER.slow, LATER.least, LATER.most);
    best = { won, late: silenceBefore(film, stretch.from, want) };
  }
  current.late = best?.late ?? null;
  return again();
}

/** The seconds that a picture stands off the middle, counted where they are many at a time. */
function secondsOff(all) {
  let sum = 0;
  let long = 0;
  const count = () => {
    if (long >= LATER.long) sum += long;
    long = 0;
  };
  for (const phase of all)
    for (const s of phase.stretches) {
      const off = [0, 1].some((a) => Math.abs(s.off[a] + phase.shift[a]) > LATER.off[a]);
      if (off) long += s.d;
      else count();
    }
  count();
  return sum;
}

const growths = (all) =>
  all.flatMap((phase) =>
    phase.stretches
      .filter((s, i) => {
        const before = phase.stretches[i - 1]?.box;
        return before && [0, 1, 2, 3].some((n) => Math.abs(s.box[n] - before[n]) > 8);
      })
      .map((stretch) => ({ phase, stretch })),
  );

/** How far each part goes when the picture leaves the middle for what comes later. */
function waysAt(all) {
  const at = all.findIndex((x) => x.apart);
  const [a, b] = [all[at - 1], all[at]];
  return [...b.start]
    .filter(([node]) => a.end.has(node) && !node.def.layout)
    .map(([n, y]) => {
      const x = a.end.get(n);
      return Math.hypot(
        ...[0, 1].map((i) => x[i] + x[i + 2] / 2 + a.shift[i] - y[i] - y[i + 2] / 2 - b.shift[i]),
      );
    });
}

/**
 * The silence before the sentence in which something comes at t: where a movement of `want` seconds
 * begins and how long it takes. `key` asks the voice to leave that room the next time the film is
 * built.
 */
function silenceBefore(film, t, want = LATER.least) {
  const cue = film.cues.find((c) => c.from <= t + 1e-3 && c.settled >= t - 1e-3);
  const line = film.lines[cue?.line];
  const word = line?.words[cue.begins];
  if (!word) return { t, until: t, d: want };
  const said = (line.words[cue.begins - 1] ?? film.lines[cue.line - 1]?.words.at(-1))?.end ?? 0;
  const end = word.start - LAST.lead;
  const earlier = film.cues.filter((c) => c.t < end - 1e-3 && c !== cue);
  const over = Math.max(said, ...earlier.map((c) => c.settled));
  const d = clamp(end - over - 0.05, LAST.shortest, want);
  return { t: Math.min(end - d, t), until: t, d, want, key: `${cue.line}|${cue.begins}` };
}
