// The round numbers on an axis: which ones, how they
// are written, and how one step fades into the next.
import { clamp, Swap, smooth } from '../../part/index.js';
import { formOf, isCurrency } from '../shared/numbers.js';

export const TICK_PX = 40;
/** Over this way a number beyond the end of its axis disappears. */
export const EDGE_FADE_PX = 24;
/** In this time the numbers of one unit go, and in the same again those of the next one come. */
export const UNIT_CHANGE_S = 0.3;
const STEP_FADE_S = 0.2;

const powerOfTen = (v) => 10 ** Math.floor(Math.log10(v) + 1e-9);

/** 3 to 5 round steps in a window this wide. */
export const roundStepFor = (width) => {
  const unit = powerOfTen(width / 4);
  return [1, 2, 2.5, 5, 10].map((k) => k * unit).find((step) => width / step <= 5 + 1e-6);
};

export const formatTick = (v) => {
  const size = Math.abs(v);
  const digits = size >= 10000 ? size.toLocaleString('en-US') : String(size);
  return v < 0 ? `−${digits}` : digits;
};

/** 0.30000000000000004 is 0.3. */
export const trimFloat = (v) => Number(v.toPrecision(12));

/**
 * The first round step from this one up whose numbers have room: fewer of them, never smaller ones.
 */
export const coarser = (step, pxPerUnit, needPx) => {
  let next = step;
  for (let i = 0; i < 9; i++) {
    if (next * pxPerUnit >= needPx) return next;
    const unit = powerOfTen(next);
    next = trimFloat([2, 5, 10].map((k) => k * unit).find((k) => k > next * 1.01));
  }
  return step;
};

const UNIT_NAMES = {
  s: /second/,
  ms: /millisecond/,
  min: /minute/,
  h: /hour/,
  d: /day/,
  m: /met(er|re)/,
  km: /kilomet/,
  cm: /centimet/,
  kg: /kilogram/,
  g: /gram/,
  kW: /kilowatt/,
  W: /watt/,
  V: /volt/,
  A: /amp/,
  B: /byte/,
  Hz: /hertz/,
  '°C': /celsius|degree/,
};
const saysUnit = (name, unit) =>
  name.split(/[^\p{L}\p{N}%°/]+/u).includes(unit) || UNIT_NAMES[unit]?.test(name.toLowerCase());

/** 'memory' and 'Gi' make 'memory (Gi)'; a name that says the unit already stays as it is. */
export function withName(name, unit) {
  if (name instanceof Swap) {
    return new Swap(withName(name.from, unit), withName(name.to, unit), name.p);
  }
  if (!unit || isAttachedUnit(unit)) return name;
  const many = formOf(unit);
  if (!name) return many;
  return saysUnit(name, many) ? name : `${name} (${many})`;
}

/** A unit that stands at every number, so that the name of the axis need not say it. */
export const isAttachedUnit = (unit) => unit === '%' || unit === '°' || isCurrency(unit);

/**
 * The steps in force at t with the share of each: two
 * of them only while one takes over from the other.
 */
export function stepShares(changes, t) {
  const shares = new Map([[changes[0].step, 1]]);
  for (const change of changes.slice(1)) {
    if (change.t >= t) break;
    const p = smooth(clamp((t - change.t) / STEP_FADE_S));
    for (const [step, share] of shares) shares.set(step, share * (1 - p));
    shares.set(change.step, (shares.get(change.step) ?? 0) + p);
  }
  return shares;
}

/**
 * The numbers an author wants on an axis, as [value,
 * words]: [0, 5, 10], or words at places, { 5: 'crash' }.
 */
export const ownTicks = (own, write) =>
  Array.isArray(own)
    ? own.map((v) => [v, write(v)])
    : Object.entries(own).map(([v, words]) => [Number(v), String(words)]);
