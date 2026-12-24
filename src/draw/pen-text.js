// Records a line of text: its words, and the signs that the fonts lack. A run whose colour is false
// keeps its room and is not written.
import { clampShare, colourName, failUnknown, fromTheme } from './arguments.js';
import { FACES } from './fonts.js';
import { SIGNS, stretches, stretchWidth } from './measure.js';
import { OP_LENGTH } from './path.js';
import { parse } from './svg-path.js';
import { TEXT } from './theme.js';

/** Where a line of text begins, in shares of its width before x. */
const BEFORE_X = { left: 0, center: 0.5, right: 1 };

/** How far the baseline lies below the optical middle, in shares of the text size. */
const MIDDLE = 0.335;

/** On a whole pixel of the screen. */
function baselineOf(pen, size) {
  const scale = pen._.scale < 2.5 ? 1 : pen._.scale;
  return Math.round(size * MIDDLE * scale) / scale;
}

export function writeText(
  pen,
  s,
  x,
  y,
  {
    size = 'm',
    weight = 600,
    font = 'ui',
    fill = 'ink',
    align = 'left',
    base = 'middle',
    digits,
    halo,
    upTo,
  },
) {
  size = fromTheme(TEXT, 'text size', size, TEXT.m);
  if (!FACES[font]) failUnknown('font', font, Object.keys(FACES));
  const look = { size, weight, font, even: digits === 'even' };
  const { parts, total } = measureParts(Array.isArray(s) ? s : [[String(s), fill]], fill, look);
  if (BEFORE_X[align] === undefined) failUnknown('align', align, Object.keys(BEFORE_X));
  const up = upTo === undefined ? 1 : clampShare(upTo);
  if (up <= 0 || !total) return total;
  const x0 = x - total * BEFORE_X[align];
  const y0 = base === 'line' ? y : y + baselineOf(pen, size);
  if (halo)
    for (const { part, dx } of parts)
      if (typeof part === 'string')
        pushLetters(pen, 'h', part, x0 + dx, y0, look, colourName(halo), up);
  writeParts(pen, parts, x0, y0, look, up);
  return total;
}

function writeParts(pen, parts, x0, y0, look, up) {
  const { size, weight, font } = look;
  const chars = parts.reduce((n, { part }) => n + part.length, 0);
  let done = 0;
  for (const { part, colour, dx, w } of parts) {
    const here = up === 1 ? 1 : clampShare((up * chars - done) / part.length);
    done += part.length;
    if (here <= 0 || colour === false) continue;
    if (typeof part !== 'string')
      drawSign(pen, part[0], x0 + dx, y0, size, weight, font, colour, here);
    else if (part.trim()) pushLetters(pen, 't', part, x0 + dx, y0, look, colour, here);
    pen._grow(x0 + dx, y0 - size * 0.75, x0 + dx + w, y0 + size * 0.22);
  }
}

function pushLetters(pen, kind, s, x, y, { size, weight, font, even }, colour, up) {
  const at = [x, y, size].map(pen._.round);
  pen._.list.push([kind, s, ...at, weight, font, colour, up, even ? 1 : 0]);
}

function drawSign(pen, c, x, y, size, weight, font, colour, upTo) {
  const [adv, d] = SIGNS[c];
  if (!d)
    return pen.rect(x + size * 0.04, y - size * 0.76, size * 0.52, size * 0.98, {
      fill: colour,
    });
  const f = (size / 1000) * (font === 'mono' ? 600 / adv : 1);
  const w = size * (font === 'mono' ? 0.078 : 0.02 + (weight / 800) * 0.098);
  const dy = font === 'mono' ? size * 0.33 - f * 330 : 0;
  const p = parse(d);
  for (let i = 0; i < p.length; i += OP_LENGTH[p[i]])
    for (let j = i + 1; j < i + OP_LENGTH[p[i]]; j += 2) {
      p[j] = x + p[j] * f;
      p[j + 1] = y + p[j + 1] * f - dy;
    }
  return pen.path(p, { stroke: colour, width: pen._.round(w), upTo });
}

/** The colour of a run: false for one that is not written, `own` for one that has none. */
function ownColour(colour, own) {
  if (colour === false) return false;
  return colour ? colourName(colour) : own;
}

function measureParts(runs, fill, look) {
  const own = colourName(fill);
  const parts = [];
  let total = 0;
  for (const [text, colour] of runs)
    for (const part of stretches(String(text), look.font)) {
      const w = stretchWidth(part, look);
      parts.push({
        part,
        colour: ownColour(colour, own),
        dx: total,
        w,
      });
      total += w;
    }
  return { parts, total };
}
