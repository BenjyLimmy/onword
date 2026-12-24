// What a drawing call is given: names from the theme or numbers, checked and rounded.
import { WIDTH } from './theme.js';

export const failUnknown = (what, v, names) => {
  throw new Error(`pen: unknown ${what} '${v}'${names ? `; there is: ${names.join(', ')}` : ''}`);
};

export const rounded2 = (v) => {
  if (!Number.isFinite(v)) throw new Error(`pen: a place or size is ${v}`);
  return Math.round(v * 100) / 100 + 0;
};

/** As fine as rounded2 when it is seen: what is drawn small to be looked at closely needs more digits. */
export const roundedFor = (scale) => {
  if (scale < 2.5) return rounded2;
  const parts = 100 * 10 ** Math.ceil(Math.log10(scale));
  return (v) => {
    if (!Number.isFinite(v)) throw new Error(`pen: a place or size is ${v}`);
    return Math.round(v * parts) / parts + 0;
  };
};

export const rounded5 = (v) => {
  if (!Number.isFinite(v)) throw new Error(`pen: a number is ${v}`);
  return Math.round(v * 1e5) / 1e5 + 0;
};

export const clampShare = (v) => {
  if (v <= 0) return 0;
  return v >= 1 ? 1 : Math.round(v * 1000) / 1000;
};

export const fromTheme = (table, what, v, or) => {
  if (v === undefined) return or;
  if (typeof v === 'number') return v;
  return table[v] ?? failUnknown(what, v, Object.keys(table));
};

export const strokeWidth = (v) => fromTheme(WIDTH, 'width', v, WIDTH.normal);

export const mix = (a, b, p) => {
  p = clampShare(p);
  if (p === 0 || a === b) return a;
  return p === 1 ? b : `(${a}~${b}~${p})`;
};

export const colourName = (c) =>
  typeof c === 'string' ? c : mix(colourName(c[0]), colourName(c[1]), c[2]);

export const see = (a, alpha) => {
  alpha = clampShare(alpha);
  return alpha === 1 ? a : `(${a}/${alpha})`;
};
