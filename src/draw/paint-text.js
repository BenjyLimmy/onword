import { cssFont } from './fonts.js';
import { DIGIT, digitCellWidth, letterWidth } from './measure.js';
import { tracking } from './theme.js';

/**
 * One stretch of text. Text on an exactly level line is moved to whole pixels by the browser, so
 * slow moves would stutter; a slope of 1 px in 2,000 about its middle lets it stand between pixels.
 * The browser takes less than 1 in 2,048 on the screen for level, so a picture drawn smaller needs
 * more of it. Text at rest on a whole pixel needs none and stays crisp.
 */
const SLOPE = 5e-4;

export function paintText(ctx, c, col) {
  const t = ctx.getTransform();
  const y = t.d * c[3] + t.f;
  if (!t.b && t.d === 1 && Math.abs(y - Math.round(y)) < 0.02) {
    paintLetters(ctx, c, col);
    return;
  }
  const m = c[2] + (letterWidth(c[1], c[6], c[5]) * c[4]) / 2;
  const slope = SLOPE / (Math.hypot(t.a, t.b) || 1);
  ctx.transform(1, slope, 0, 1, 0, -slope * m);
  paintLetters(ctx, c, col);
  ctx.setTransform(t);
}

function paintLetters(ctx, c, col) {
  const [kind, s, x, y, size, weight, face, fill, up, even] = c;
  const colour = col(fill);
  ctx.font = cssFont(face, weight, size);
  ctx.letterSpacing = `${tracking(size, face) * size}px`;
  ctx.fillStyle = colour;
  if (kind === 'h') {
    paintHalo(ctx, c, colour);
    return;
  }
  // the maths face is thin beside Figtree: a hairline of its own colour
  const math = face.startsWith('math') ? size * 0.014 : 0;
  if (math) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = math;
    ctx.lineCap = 'butt';
  }

  const print = (text, at) => {
    ctx.fillText(text, at, y);
    if (math) ctx.strokeText(text, at, y);
  };
  if (up === 1 && !even) print(s, x);
  else paintOneByOne(ctx, c, colour, print);
}

function paintHalo(ctx, [, s, x, y, size, , , , up], colour) {
  ctx.save();
  ctx.globalAlpha *= Math.min(1, up * 2);
  ctx.strokeStyle = colour;
  ctx.lineWidth = size * 0.34;
  ctx.lineCap = 'round';
  ctx.strokeText(s, x, y);
  ctx.restore();
}

function paintOneByOne(ctx, c, colour, print) {
  const s = c[1];
  const up = c[8];
  const n = s.length;
  const lag = Math.min(4 / (n + 1), 0.2);
  const full = (n - 1) * lag + 1;
  const places = c[9] ? evenPlaces(c) : ownPlaces(c);
  for (let i = 0; i < n; i++) {
    const p = up === 1 ? 1 : Math.max(0, Math.min(1, up * full - i * lag));
    if (p <= 0 || s[i] === ' ') continue;
    if (p === 1) print(s[i], places[i]);
    else writeLetter(ctx, s[i], places[i], c, colour, p);
  }
}

function evenPlaces([, s, x, , size, weight, face]) {
  const track = tracking(size, face) * size;
  const cell = digitCellWidth(face, weight) * size;
  let at = x;
  return Array.from({ length: s.length }, (_, i) => {
    const own = letterWidth(s[i], face, weight) * size;
    const digit = DIGIT.test(s[i]);
    const begin = at + (digit ? (cell - own) / 2 : 0);
    at += (digit ? cell : own) + track;
    return begin;
  });
}

/** Where each letter begins as the font sets it, kerning included. */
function ownPlaces([, s, x, , size, weight, face]) {
  const track = tracking(size, face) * size;
  const before = (i) =>
    (letterWidth(s.slice(0, i + 1), face, weight) - letterWidth(s[i], face, weight)) * size;
  return Array.from({ length: s.length }, (_, i) => x + before(i) + i * track);
}

/** A letter that is being written: its outline first, then its ink. */
function writeLetter(ctx, ch, x, [, , , y, size], colour, p) {
  const alpha = ctx.globalAlpha;
  const ink = Math.max(0, (p - 0.55) / 0.45);
  if (ink > 0) {
    ctx.globalAlpha = alpha * ink;
    ctx.fillText(ch, x, y);
  }
  ctx.globalAlpha = alpha * (1 - ink * ink);
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(1.5, size * 0.03);
  ctx.lineCap = 'round';
  ctx.setLineDash([Math.min(1, p / 0.6) * size * 3.2, size * 12]);
  ctx.strokeText(ch, x, y);
  ctx.setLineDash([]);
  ctx.globalAlpha = alpha;
}
