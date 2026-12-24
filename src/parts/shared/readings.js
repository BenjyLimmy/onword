// Numbers that are read off a drawing while it moves: how many decimals they keep over the whole
// film, and how they are told.
import { amount, Swap } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { decimalsOf, written } from './numbers.js';

/** Seconds in which '16.00' becomes '16'. */
const SETTLE_S = 0.25;
const STEP_S = 0.05;

const isAlike = (a, b) => Object.is(a, b) || Math.abs(a - b) < 1e-9;

const keptBy = (node, name, t) => node.keeps?.[name]?.findLast((step) => step.t <= t);

/**
 * The digits of a number() that follows a function: what it needs where it rests, the finer of its
 * two ends on the way.
 */
export const restingDigits = (node) => keptBy(node, 'value', clock.t)?.digits ?? 0;

/**
 * Before the first cue, and a moment after every cue when its changes are over, or just before the
 * next one.
 */
export function restMoments(film) {
  const { cues, duration } = film;
  if (!cues.length) return [0.05];
  const after = cues.map((cue, i) =>
    Math.min(cue.settled + 0.05, (cues[i + 1]?.t ?? Infinity) - 0.02, duration - 0.02),
  );
  return [Math.max(0.05, cues[0].t - 0.02), ...after];
}

/** The numbers of a piece at the moments at which they rest: { name: [{ t, v, digits }] }. */
function restingNumbers(film, setClock, node, moments) {
  const found = {};
  for (const t of moments) {
    setClock(t - 0.03);
    if (film.presence(node) < 0.02) continue;
    const before = node.def.counts.call(node);
    setClock(t);
    const now = node.def.counts.call(node);
    for (const [name, v] of Object.entries(now)) {
      if (!isAlike(v, before[name]) || !Number.isFinite(v)) continue;
      found[name] ??= [];
      found[name].push({ t, v, digits: (node.def.reading ?? decimalsOf)(v) });
    }
  }
  return found;
}

/** From which second on a number is written with how many digits. `at(t)` is its value. */
function stepsBetween(rests, at) {
  const steps = [{ t: -Infinity, digits: rests[0].digits }];
  rests.slice(1).forEach((b, i) => {
    const a = rests[i];
    if (isAlike(a.v, b.v)) return;
    let setsOut = a.t;
    let arrives = b.t;
    while (setsOut < arrives && isAlike(at(setsOut + STEP_S), a.v)) setsOut += STEP_S;
    while (arrives > setsOut && isAlike(at(arrives - STEP_S), b.v)) arrives -= STEP_S;
    steps.push({ t: setsOut, digits: Math.max(a.digits, b.digits) });
    steps.push({ t: arrives, digits: b.digits });
  });
  return steps;
}

/**
 * The digits after the point of the numbers of a piece: where they rest as many as they need, on
 * the way as many as the finer of its two ends. `def.counts()` gives the numbers by name;
 * `node.keeps` gets [{ t, digits }] for each.
 */
export function keepDigits(film, setClock, nodes) {
  const moments = restMoments(film);
  for (const node of nodes) {
    node.keeps = null;
    const resting = restingNumbers(film, setClock, node, moments);
    const steps = Object.entries(resting).map(([name, rests]) => {
      const at = (t) => {
        setClock(t);
        return node.def.counts.call(node)[name];
      };
      return [name, stepsBetween(rests, at)];
    });
    node.keeps = Object.fromEntries(steps);
  }
}

/** The same digits for all the numbers of a piece: (1.5, 2.0). */
export function sameDigits(keeps) {
  const names = Object.keys(keeps ?? {});
  const times = [...new Set(names.flatMap((name) => keeps[name].map(({ t }) => t)))];
  const digitsAt = (t) => names.map((n) => keeps[n].findLast((step) => step.t <= t)?.digits ?? 0);
  const steps = times.sort((a, b) => a - b).map((t) => ({ t, digits: Math.max(...digitsAt(t)) }));
  return Object.fromEntries(names.map((name) => [name, steps]));
}

/** What `write()` gives, also while the digits of a number in it come or go. */
export function turning(node, write) {
  const { t } = clock;
  const starts = Object.keys(node.keeps ?? {}).map((name) => keptBy(node, name, t)?.t);
  const since = Math.max(-Infinity, ...starts.map((start) => start ?? -Infinity));
  const now = write();
  if (t - since >= SETTLE_S) return now;
  node.keepsAt = since - 1e-6;
  const before = write();
  node.keepsAt = null;
  return before === now ? now : new Swap(before, now, (t - since) / SETTLE_S);
}

/** One number of a piece, with the digits it keeps. */
export function writeKept(node, name, v) {
  const asked = node.tracks.digits?.target();
  const kept = () => keptBy(node, name, node.keepsAt ?? clock.t)?.digits;
  return written(v, asked ?? kept() ?? Math.min(decimalsOf(v), 2));
}

/** The numbers a piece shows by itself, unless the author gave the words. */
export function wordsOrNumber(node, { label, show }, tell) {
  if (amount(label) || !amount(show)) return label;
  if (!(show instanceof Swap)) return turning(node, () => tell(show));
  return new Swap(show.from && tell(show.from), show.to && tell(show.to), show.p);
}
