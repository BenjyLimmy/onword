// How a number is written: thousands, decimals, unit, and the value behind a name.

/** 1234567.891 with 1 digit: 1,234,567.9 */
export const digits = (v, places = 0) => {
  const [whole, rest] = Math.abs(v).toFixed(places).split('.');
  const s = whole.replace(/\B(?=(\d{3})+$)/g, ',') + (rest ? `.${rest}` : '');
  return v < 0 && /[1-9]/.test(s) ? `\u2212${s}` : s;
};

/** What a name stands for, as a function that is asked at every frame. */
export function readerOf(x) {
  if (x?.isValue) return () => x.now;
  return typeof x === 'function' ? x : () => x;
}

/** Digits after the point that v has, when it is written with at most so many. */
export const decimalsUpTo = (most, v) =>
  Number.isFinite(v) ? (String(+v.toFixed(most)).split('.')[1] ?? '').length : 0;

/** Digits after the point that v needs; 2 for one that does not end. */
export const decimalsOf = (v) => {
  for (let places = 0; places <= 3; places++) {
    const off = Math.abs(v - Number(v.toFixed(places)));
    if (off < 1e-6 * Math.max(1, Math.abs(v))) return places;
  }
  return 2;
};

/**
 * Digits after the point that a reader wants: as many as it needs, but no more than three figures
 * in all: 12.5, 6.25, 1.56, 990.
 */
export function decimalsWorthShowing(v) {
  if (Math.abs(v) >= 99.95) return 0;
  return Math.min(decimalsOf(v), Math.abs(v) >= 9.995 ? 1 : 2);
}

function withoutSign(v, places) {
  if (!Number.isFinite(v)) return '∞';
  return Math.abs(v) < 9999.5 ? Math.abs(v).toFixed(places) : digits(Math.abs(v), places);
}

/** The value of a name, as it is written: always with the same digits after the point. */
export function written(v, places) {
  if (typeof v !== 'number') return String(v ?? '');
  const s = withoutSign(v, places);
  return v < 0 && /[1-9∞]/.test(s) ? `−${s}` : s;
}

/** A unit that stands right behind its number: 5%, 20°, 3×. */
export const isTight = (unit) => /^[%°×]/.test(unit ?? '');
/** One that stands before it: €3,000. */
export const isCurrency = (unit) => /^[$€£¥]$/.test(unit ?? '');

/** 'server|servers': the first form is for the number 1, as it is written. */
export function formOf(unit, s) {
  const forms = String(unit ?? '').split('|');
  return s === '1' ? forms[0] : forms.at(-1);
}

/** A number that is written already, with its unit: the same way in every part. */
export function withUnit(s, unit) {
  if (!unit) return s;
  if (isCurrency(unit)) return s.replace(/^−?/, (minus) => minus + unit);
  const form = formOf(unit, s);
  return isTight(form) ? s + form : `${s} ${form}`;
}

/**
 * The unit of a line of numbers: `before` stands at each of them, `behind` only at the last one.
 */
export function unitOnLine(unit) {
  if (!unit || isCurrency(unit)) return { before: unit ?? '', behind: '' };
  const form = formOf(unit);
  return { before: '', behind: isTight(form) ? form : ` ${form}` };
}
