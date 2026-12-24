// The values in a formula: how much room their digits need through the film.
import { clock, setClock } from '../../time/index.js';
import { decimalsOf, written } from '../shared/numbers.js';
import { joinedStretches, stretches, TICK } from '../shared/steady-width.js';
import { textWidth } from '../shared/tex/letter-widths.js';

export const widerOf = (a, b) => (textWidth(b) > textWidth(a) + 1e-6 ? b : a);

/** What each value is at every tick from t0 to t1: [[value of each name], ...]. */
function sampled(values, t0, t1) {
  const { t, settled } = clock;
  const length = Math.max(2, Math.ceil((t1 - t0) / TICK) + 1);
  const samples = Array.from({ length }, (_, i) => {
    setClock(Math.min(t0 + i * TICK, t1 - 1e-3));
    return Object.values(values).map((read) => {
      try {
        return read();
      } catch {
        return 0;
      }
    });
  });
  setClock(t, settled);
  return samples;
}

/**
 * The digits after the point that each value needs
 * where it rests, or where it sets out and arrives.
 */
function digitsOf(names, samples, spells) {
  const rests = spells.filter((spell) => spell.still).map((spell) => samples[spell.from]);
  if (!spells[0]?.still) rests.push(samples[0]);
  if (!spells.some((spell) => spell.still)) rests.push(samples.at(-1));
  const needed = (v) => (typeof v === 'number' ? decimalsOf(v) : 0);
  return Object.fromEntries(
    names.map((name, j) => [name, Math.max(0, ...rests.map((values) => needed(values[j])))]),
  );
}

/**
 * Looks at the values of a form from t0 to t1; in a matrix all numbers are
 * of one kind. Gives { digits, spells: [{ a, b, still, text }] }: stretches
 * of rest or of change, with the widest text of each value in it.
 */
export function surveyValues(values, t0, t1, isMatrix) {
  const names = Object.keys(values);
  const samples = sampled(values, t0, t1);
  const isSame = (a, b) => Object.is(a, b) || Math.abs(a - b) < 1e-9;
  const isStill = (i) => samples[i].every((v, j) => isSame(v, samples[i + 1][j]));
  const found = stretches(samples.length, isStill);
  const digits = digitsOf(names, samples, found);
  if (isMatrix) {
    const most = Math.max(...Object.values(digits));
    for (const name of names) digits[name] = most;
  }
  const spells = joinedStretches(found);
  for (const spell of spells) {
    spell.a = t0 + spell.from * TICK;
    spell.b = t0 + spell.to * TICK;
    const texts = names.map((name, j) =>
      samples
        .slice(spell.from, spell.to + 1)
        .reduce((widest, now) => widerOf(widest, written(now[j], digits[name])), ''),
    );
    const widest = texts.reduce(widerOf, '');
    spell.text = Object.fromEntries(names.map((name, j) => [name, isMatrix ? widest : texts[j]]));
  }
  return { digits, spells };
}

/** The layout of a form at a moment: { terms, w, asc, desc }. */
export const layoutAt = (form, t) =>
  form.steps?.findLast((step, i) => !i || step.t <= t + 1e-6).laid ?? form.laid;

/** A value keeps to the sign it stands against, so that its other end may grow and shrink. */
export function keptSide(term, laid, isMatrix) {
  // the last digits of a column stand under each other, a minus hangs out
  if (isMatrix) return 'right';
  const row = laid.terms.filter(
    (other) => other !== term && other.branch === term.branch && Math.abs(other.y - term.y) < 0.01,
  );
  const next = row.find((other) => other.x > term.x);
  const isFirst = !row.some((other) => other.x < term.x);
  return next && (isFirst || next.x - term.x - term.w < 0.1) ? 'right' : 'left';
}
