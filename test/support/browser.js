// What a film needs of a browser while it is built: fonts, and the width of a text.
import { loadFonts } from '../../src/draw/index.js';

const NARROW = /[iljtf.,:;'|!() ]/;
const WIDE = /[mwMW]/;

/** The width of a letter at 1 px, near enough to that of the real fonts. */
function letterWidth(letter, font) {
  if (font.includes('Mono')) return 0.6;
  if (font.includes('KaTeX') && /\d/.test(letter)) return 0.5;
  if (NARROW.test(letter)) return 0.3;
  return WIDE.test(letter) ? 0.85 : 0.55;
}

class TextGauge {
  font = '';

  measureText(text) {
    const px = Number(this.font.match(/([\d.]+)px/)[1]);
    const letters = [...text].map((letter) => letterWidth(letter, this.font));
    return { width: px * letters.reduce((sum, width) => sum + width, 0) };
  }
}

globalThis.FontFace = class {
  async load() {
    return this;
  }
};
globalThis.document = {
  compatMode: 'CSS1Compat', // KaTeX refuses to work in a page without it
  fonts: { add() {} },
  createElement: () => ({ getContext: () => new TextGauge() }),
};
await loadFonts();
