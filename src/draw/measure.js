// How wide a line of text is, and the signs that the fonts lack.

import { failUnknown, fromTheme } from './arguments.js';
import { cssFont, FACES, fontsIn } from './fonts.js';
import { TEXT, tracking } from './theme.js';

/**
 * Signs the fonts lack, drawn by hand: [advance, path] in thousandths of the text size, baseline at
 * 0, y down.
 */
const ARROW = 'M60 -330 H700 M480 -550 L700 -330 L480 -110';
export const SIGNS = {
  '→': [780, ARROW],
  '←': [780, 'M720 -330 H80 M300 -550 L80 -330 L300 -110'],
  '↑': [600, 'M300 -10 V-660 M80 -440 L300 -660 L520 -440'],
  '↓': [600, 'M300 -690 V-40 M80 -260 L300 -40 L520 -260'],
  '↔': [900, 'M80 -330 H820 M270 -520 L80 -330 L270 -140 M630 -520 L820 -330 L630 -140'],
  '⇒': [820, 'M60 -430 H610 M60 -230 H610 M500 -580 L750 -330 L500 -80'],
  '≈': [
    640,
    'M90 -400 C170 -500 250 -500 320 -440 C390 -380 470 -380 550 -480 M90 -200 C170 -300 250 -300 320 -240 C390 -180 470 -180 550 -280',
  ],
  '≠': [640, 'M90 -430 H550 M90 -230 H550 M450 -580 L190 -80'],
  '≤': [640, 'M530 -580 L110 -380 L530 -180 M110 -40 H530'],
  '≥': [640, 'M110 -580 L530 -380 L110 -180 M110 -40 H530'],
  '∞': [
    920,
    'M460 -330 C380 -450 310 -510 230 -510 C130 -510 70 -430 70 -330 C70 -230 130 -150 230 -150 C310 -150 380 -210 460 -330 C540 -450 610 -510 690 -510 C790 -510 850 -430 850 -330 C850 -230 790 -150 690 -150 C610 -150 540 -210 460 -330 Z',
  ],
  '√': [700, 'M50 -330 L150 -370 L290 -40 L480 -700 H660'],
  '✓': [740, 'M90 -310 L290 -100 L650 -570'],
  '✗': [680, 'M110 -560 L570 -100 M570 -560 L110 -100'],
  '█': [600, null],
};

/** What the two text fonts hold, read from their character tables. */
const IN_FONTS =
  /^[\x20-\x7e\xa0-\xac\xae-\xff\u0131\u0152\u0153\u02c6\u02da\u02dc\u2013\u2014\u2018-\u201a\u201c-\u201e\u2022\u2026\u2039\u203a\u2044\u20ac\u2122\u2212\u2215]*$/;
const isInFont = (s, face) => (face !== 'ui' && face !== 'mono') || IN_FONTS.test(s);

let gauge = null;
const widths = new Map();
const GAUGE_PX = 200; // measured once at this size; widths grow in proportion

export function letterWidth(s, face, weight) {
  const key = face + weight + s;
  let w = widths.get(key);
  if (w === undefined) {
    if (!fontsIn) throw new Error('pen: measure() before loadFonts() has finished');
    gauge ??= Object.assign(document.createElement('canvas').getContext('2d'), {
      textRendering: 'geometricPrecision',
      fontKerning: 'normal',
    });
    gauge.font = cssFont(face, weight, GAUGE_PX);
    w = gauge.measureText(s).width / GAUGE_PX;
    widths.set(key, w);
  }
  return w;
}

export const DIGIT = /[0-9]/;
const digitCells = {};

export function digitCellWidth(face, weight) {
  const key = face + weight;
  if (digitCells[key] === undefined) {
    const widest = Math.max(...[...'0123456789'].map((d) => letterWidth(d, face, weight)));
    digitCells[key] = widest * (face === 'ui' ? 0.95 : 1); // the widest digits bring their own air
  }
  return digitCells[key];
}

/** Splits a string into stretches the font holds and signs drawn by hand. */
export function stretches(s, face) {
  if (isInFont(s, face)) return [s];
  const out = [];
  let run = '';
  for (const c of s) {
    if (IN_FONTS.test(c)) {
      run += c;
      continue;
    }
    if (!SIGNS[c])
      throw new Error(
        `pen: no font has the sign '${c}' (U+${c.codePointAt(0).toString(16)}); drawn by hand are ${Object.keys(SIGNS).join(' ')}`,
      );
    if (run) out.push(run);
    run = '';
    out.push([c]);
  }
  if (run) out.push(run);
  return out;
}

export function runWidth(s, size, face, weight, digits) {
  if (!digits) return (letterWidth(s, face, weight) + s.length * tracking(size, face)) * size;
  let w = 0;
  for (const c of s)
    w += DIGIT.test(c) ? digitCellWidth(face, weight) : letterWidth(c, face, weight);
  return (w + s.length * tracking(size, face)) * size;
}

const signWidth = (c, size, face) => (face === 'mono' ? 0.6 : SIGNS[c][0] / 1000) * size;

export const stretchWidth = (part, { size, font, weight, even }) =>
  typeof part === 'string'
    ? runWidth(part, size, font, weight, even)
    : signWidth(part[0], size, font);

/** Width in px of a line of text. { size, weight, font, digits: 'even' } as in pen.text. */
export function measure(s, { size = 'm', weight = 600, font = 'ui', digits } = {}) {
  size = fromTheme(TEXT, 'text size', size, TEXT.m);
  if (!FACES[font]) failUnknown('font', font, Object.keys(FACES));
  const look = { size, weight, font, even: digits === 'even' };
  let w = 0;
  for (const part of stretches(String(s), font)) w += stretchWidth(part, look);
  return w;
}
