// The room of a formula, and where each of its forms stands in it.
import { clamp, rig } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { readerOf } from '../shared/numbers.js';
import { REST, TICK } from '../shared/steady-width.js';
import { textWidth } from '../shared/tex/letter-widths.js';
import { typeset } from '../shared/tex/typeset.js';
import { worthOf } from './matching.js';
import { keptSide, surveyValues, widerOf } from './values.js';

/** The height of a fraction's bar over the line of the letters. */
export const BAR_HEIGHT_EM = 0.25;
/**
 * What stays in a formula does not move, unless the new form
 * then stood more than this beside the middle: it goes there.
 */
const MOST_ASIDE_PX = 60;
/** The same for a formula that is written term by term: it would move with every one of them. */
const MOST_ASIDE_GROWING_PX = 300;
/** A gap as wide as one digit beside a sign is not seen. */
const UNSEEN_GAP_EM = 0.55;

/** The layouts of a form that are ever seen from t0 to t1. */
function layoutsBetween({ steps, laid }, t0, t1) {
  const all = steps ?? [{ laid }];
  const seen = all.filter(({ t }, i) => !t || (t < t1 && (all[i + 1]?.t ?? Infinity) > t0));
  return [...new Set(seen.map((step) => step.laid))];
}

/**
 * Tells of two forms whether they follow each other in quick steps, as one that
 * grows: what is written stays then. One that stands for longer stands in the middle.
 */
function growingTest(forms, since) {
  const isKept = (i) =>
    i > 0 && i < forms.length && forms[i].kids.some((kid) => forms[i - 1].kids.includes(kid));
  const isQuick = (i) => isKept(i) && since[i] - since[i - 1] < REST;
  return (a, b) => {
    const i = Math.max(forms.indexOf(a), forms.indexOf(b));
    return a !== b && isQuick(i) && (isQuick(i - 1) || isQuick(i + 1));
  };
}

/** The shift [{ by, worth }] that leaves as much as possible where it is. */
function medianShift(shifts) {
  const sorted = shifts.sort((a, b) => a.by - b.by);
  const half = sorted.reduce((sum, { worth }) => sum + worth, 0) / 2;
  let sum = 0;
  return sorted.find(({ worth }) => {
    sum += worth;
    return sum >= half;
  })?.by;
}

/** Where a layout begins, when its neighbour begins at `start`, both { form, laid }. */
function startBeside({ form, laid }, neighbour, start, w, mostAside) {
  const shifts = form.kids.flatMap((kid, j) => {
    const nth = neighbour.form.kids.indexOf(kid);
    if (nth < 0) return [];
    const own = laid.terms[j];
    return [{ by: start + neighbour.laid.terms[nth].x - own.x, worth: worthOf(own) }];
  });
  const middle = (w - laid.w) / 2;
  const still = medianShift(shifts) ?? middle;
  return clamp(Math.abs(still - middle) <= mostAside ? still : middle, 0, w - laid.w);
}

/**
 * { w, half, at } in em for the picture from t0 to t1; `at` says for every layout where it begins.
 */
function planFor(node, t0, t1) {
  const { first, keys } = node.tracks.form;
  const changes = [{ t: -Infinity, to: first }, ...keys];
  const shown = changes.filter(
    ({ t }, j) => t < t1 && (changes[j + 1]?.t ?? Infinity) > Math.max(t0, t),
  );
  const forms = [...new Set(shown.map((change) => change.to))];
  for (const form of forms) settleRooms(node, form, changes);
  const all = forms.flatMap((form) => layoutsBetween(form, t0, t1).map((laid) => ({ form, laid })));
  const since = forms.map((form) => Math.max(t0, shown.find(({ to }) => to === form).t));
  const isGrowing = growingTest(forms, since);

  const w = Math.max(...all.map(({ laid }) => laid.w));
  const widest = all.findIndex(({ laid }) => laid.w === w);
  const at = new Map([[all[widest].laid, 0]]);
  const place = (one, neighbour) => {
    if (at.has(one.laid)) return;
    const px = isGrowing(one.form, neighbour.form) ? MOST_ASIDE_GROWING_PX : MOST_ASIDE_PX;
    at.set(one.laid, startBeside(one, neighbour, at.get(neighbour.laid), w, px / node.em));
  };
  for (let j = widest + 1; j < all.length; j++) place(all[j], all[j - 1]);
  for (let j = widest - 1; j >= 0; j--) place(all[j], all[j + 1]);
  const halfOf = ({ laid }) => Math.max(laid.asc - BAR_HEIGHT_EM, laid.desc + BAR_HEIGHT_EM);
  return { w, at, half: Math.max(...all.map(halfOf)) };
}

/** When the layout of a form changes while it stands from t0 to t1, and to which: [{ t, laid }]. */
function stepsBetween(form, { values, layoutOf, isMatrix }, t0, t1) {
  const names = Object.keys(values);
  const { digits, spells } = surveyValues(values, t0, Math.max(t1, t0 + 2 * TICK), isMatrix);
  for (const term of form.laid.terms) {
    if (term.slot) term.places = Math.max(term.places ?? 0, digits[term.slot]);
  }
  const widestIn = (some) =>
    Object.fromEntries(
      names.map((name) => [name, some.map((spell) => spell.text[name]).reduce(widerOf, '')]),
    );

  const widest = widestIn(spells);
  const isUnseen = (name, text) => textWidth(widest[name]) - textWidth(text) <= UNSEEN_GAP_EM;
  const rests = spells.filter((spell) => spell.still);
  if (rests.every(({ text }) => names.every((name) => isUnseen(name, text[name])))) {
    return [{ t: t0, laid: layoutOf(widest) }];
  }

  return spells.flatMap((spell, i) => {
    if (spell.still) return i ? [] : [{ t: t0, laid: layoutOf(spell.text) }];
    const before = spells[i - 1];
    const after = spells[i + 1];
    const beside = [spell, before, after].filter(Boolean);
    const wide = { t: spell.a, laid: layoutOf(widestIn(beside)) };
    if (!after) return [wide];
    return [wide, { t: Math.max(spell.a + 1e-3, spell.b - 0.2), laid: layoutOf(after.text) }];
  });
}

export const roomVerbs = {};

/**
 * The room of all forms of this picture, and where each of them
 * stands in it: what stays from one to the next does not move.
 */
export function planRooms(formula) {
  const { film } = rig;
  const { pictures, duration } = film;
  const t = clock.t === Infinity ? duration : clock.t;
  const i = Math.max(
    0,
    pictures.findLastIndex((picture) => picture.t <= t + 1e-6),
  );
  if (formula.planned !== film) {
    formula.plans = new Map();
    formula.planned = film;
  }
  if (!formula.plans.has(i)) {
    formula.plans.set(i, planFor(formula, pictures[i]?.t ?? 0, pictures[i + 1]?.t ?? duration + 1));
  }
  return formula.plans.get(i);
}

/**
 * The places of a form whose values change. A digit more or less changes
 * nothing. For more of them it widens once as the changes begin and narrows once
 * when they are over: a sign stands still while the numbers beside it change.
 */
function settleRooms(formula, form, changes) {
  const { film } = rig;
  const { src, names, laid } = form;
  if (form.settled === film || !laid.terms.some((term) => term.slot)) return;
  form.settled = film;
  form.laids ??= new Map();
  const isMatrix = /matrix\}/.test(src);
  const colours = Object.keys(film.colours);
  const used = [...new Set(laid.terms.map((term) => term.slot).filter(Boolean))];
  const values = Object.fromEntries(used.map((name) => [name, readerOf(names[name])]));
  const layoutOf = (text) => {
    const key = JSON.stringify(text);
    if (!form.laids.has(key)) {
      const slots = Object.fromEntries(Object.keys(names).map((name) => [name, text[name] ?? '0']));
      form.laids.set(key, typeset(src, { colours, slots }));
    }
    return form.laids.get(key);
  };
  const steps = changes.flatMap(({ t, to }, j) => {
    if (to !== form) return [];
    const until = Math.min(changes[j + 1]?.t ?? Infinity, film.duration);
    return stepsBetween(form, { values, layoutOf, isMatrix }, Math.max(0, t), until);
  });
  form.steps = steps.filter((step, i) => !i || step.laid !== steps[i - 1].laid);
  for (const one of [...form.laids.values(), laid]) {
    for (const term of one.terms) {
      if (term.slot) term.side = keptSide(term, one, isMatrix);
    }
  }
  formula.touched.push(...form.steps.slice(1).map((step) => step.t));
}
