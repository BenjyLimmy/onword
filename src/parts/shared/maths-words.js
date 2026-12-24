// A few words or signs written into a drawing. What is mathematics
// has the face of `formula`, so that an r is the same r everywhere.
import { amount, mix, rig, Swap } from '../../part/index.js';
import { turns } from '../../time/index.js';
import { drawTerm } from './tex/draw-term.js';
import { typeset } from './tex/typeset.js';

/** px of an em beside a drawing, and of plain words beside signs of that size. */
const EM_PX = { s: 52, m: 68, l: 100, xl: 130 };
const PLAIN_PX = { s: 40, m: 40, l: 52, xl: 72 };

const SIGN_NAMES =
  /^(pi|alpha|beta|gamma|delta|epsilon|theta|lambda|mu|rho|sigma|tau|phi|omega|Delta|Sigma|Omega|sin|cos|tan|log|ln|sqrt|sum|int|frac|cdot|times|infty|text)$/;

/**
 * Whether this is read as a formula: numbers, single letters
 * and the names of signs, or a colour of the film round them.
 */
function isMaths(source) {
  const text = String(source);
  const isColour = (word) => text.includes(`${word}{`) && rig.film?.colours[word];
  const words = text.match(/[\p{L}]+/gu) ?? [];
  return words.every((word) => word.length <= 1 || SIGN_NAMES.test(word) || isColour(word));
}

function typesetOrNull(source) {
  // a sign at the end keeps the room that it has before a term
  const text = String(source).replace(/(\*|×|[+=])\s*$/, '$1 {}');
  try {
    return typeset(text, { colours: Object.keys(rig.film?.colours ?? {}) });
  } catch {
    return null;
  }
}

/** How it will be written: { w, h, maths, em } in px. */
export function mathsRoom(pen, source, size = 'l') {
  if (source instanceof Swap) {
    const from = mathsRoom(pen, source.from, size);
    const to = mathsRoom(pen, source.to, size);
    return { w: mix(from.w, to.w, source.p), h: Math.max(from.h, to.h) };
  }
  if (source === undefined || source === null || source === '') return { w: 0, h: 0 };
  const maths = isMaths(source) && typesetOrNull(source);
  if (maths) {
    const em = EM_PX[size] ?? size;
    return { w: maths.w * em, h: Math.max(0.72, maths.asc + maths.desc) * em, maths, em };
  }
  const px = PLAIN_PX[size] ?? size;
  return { w: pen.measure(String(source), { size: px }), h: px * 0.95 };
}

/** Writes it with its middle, or its left or right end, at x, y. Returns its width. */
export function writeMaths(pen, source, x, y, options = {}) {
  const { size = 'l', fill = 'ink', align = 'center', halo } = options;
  if (source instanceof Swap) {
    const [old, fresh] = turns(source);
    if (old) pen.group({ alpha: old }, () => writeMaths(pen, source.from, x, y, options));
    if (fresh) {
      pen.group({ alpha: fresh * amount(source.to) }, () =>
        writeMaths(pen, source.to, x, y, options),
      );
    }
    return mathsRoom(pen, source, size).w;
  }
  const { w, maths, em } = mathsRoom(pen, source, size);
  if (!w) return 0;
  const left = x - ({ center: w / 2, right: w }[align] ?? 0);
  if (!maths) {
    pen.text(String(source), left, y, { size: PLAIN_PX[size] ?? size, fill, halo });
    return w;
  }
  const base = y + ((maths.asc - maths.desc) / 2) * em;
  const hues = rig.film?.colours ?? {};
  for (const term of maths.terms) {
    const ink = term.hue ? `${hues[term.hue] ?? term.hue}.ink` : fill;
    const line = base + term.y * em;
    const room = { x: left + term.x * em, y: line, w: term.w * em, h: term.h * em };
    drawTerm(pen, term, room, { base: line, em: em * term.size, fill: ink, halo });
  }
  return w;
}
