// The terms of a formula: signs, numbers, words, bars and outlines.

const isDigits = (glyph) => /^[0-9]+$/.test(glyph.sign);
const isPoint = (glyph) => /^[.,]$/.test(glyph.sign);
const isUpright = (glyph) => glyph.font === 'math' && /^[A-Za-z' ]+$/.test(glyph.sign);

/** Whether a glyph goes on in the same line and the same look where the one before it ends. */
const continues = (previous, glyph) =>
  glyph?.kind === 'glyph' &&
  glyph.slot === previous.slot &&
  glyph.branch === previous.branch &&
  glyph.size === previous.size &&
  glyph.hue === previous.hue &&
  Math.abs(glyph.y - previous.y) < 1e-4 &&
  Math.abs(previous.x + previous.w - glyph.x) < 2e-3;

/**
 * Whether the glyph after `last` belongs to the term that
 * `first` begins: one number, one word, or one value.
 */
function belongs(first, last, glyph, following) {
  if (first.slot) return glyph?.kind === 'glyph' && glyph.slot === first.slot;
  if (!continues(last, glyph)) return false;
  if (isUpright(first)) return isUpright(glyph);
  if (!/^[0-9]/.test(first.sign) && first.sign !== '.') return false;
  if (isDigits(glyph) || glyph.sign === '%') return true;
  return isPoint(glyph) && continues(glyph, following) && isDigits(following);
}

/** The term of glyphs that belong together. */
function termOf(glyphs) {
  const [first] = glyphs;
  const last = glyphs.at(-1);
  const text = glyphs.map((glyph) => glyph.sign).join('');
  const isOneFont = glyphs.every((glyph) => glyph.font === first.font);
  const term = {
    ...first,
    asc: Math.max(...glyphs.map((glyph) => glyph.asc)),
    desc: Math.max(...glyphs.map((glyph) => glyph.desc)),
    w: last.x + last.w - first.x,
    text,
    parts:
      isOneFont && !first.slot
        ? [{ sign: text, font: first.font, dx: 0 }]
        : glyphs.map(({ sign, font, x }) => ({ sign, font, dx: (x - first.x) / first.size })),
    // three dots are three dots, at whatever height they were set
    key: first.slot ? `slot:${first.slot}` : text.replace('⋯', '…'),
  };
  const digits = text.replace(/,/g, '');
  if (/^\d*\.?\d+$/.test(digits) && !first.slot) term.number = Number(digits);
  return term;
}

function keyOf({ kind, isRoot }) {
  if (kind === 'bar') return '/';
  return isRoot ? 'root' : kind;
}

/**
 * Glyphs that make one number or one word become one
 * term; every other glyph, bar or outline is a term.
 */
export function joinTerms(items) {
  const terms = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.kind !== 'glyph') {
      terms.push({ ...item, key: keyOf(item), text: '', parts: null });
      continue;
    }
    const glyphs = [item];
    while (belongs(item, items[i], items[i + 1], items[i + 2])) {
      glyphs.push(items[i + 1]);
      i++;
    }
    terms.push(termOf(glyphs));
  }
  return terms;
}

/** How far a term reaches over and under the baseline of the formula. */
export const topOf = (term) => (term.kind === 'glyph' ? term.asc - term.y : -term.y);
export const bottomOf = (term) => (term.kind === 'glyph' ? term.desc + term.y : term.y + term.h);
