// The frame round a layout: its size, its border, its title, and the box it folds into.

import { WIDTH } from '../../draw/index.js';
import { framedHere, hugged } from '../../layout/index.js';
import { amount, clamp, mix, PX, panel, Swap, smooth } from '../../part/index.js';
import { clock, travel } from '../../time/index.js';
import { boxSize } from '../shared/box-sizes.js';
import {
  foldedSize,
  framePad,
  isFolded,
  padOf,
  titleMiddle,
  titlePx,
  titleSize,
} from '../shared/frame-titles.js';
import { widestWords } from '../shared/word-widths.js';

/** Puts the frame's room round a size, or the size of the one box it folds into. */
export function framedSize(node, pen, s, content) {
  if (isFolded(s)) return sizeAsBox(node, pen, s);
  const pad = framePad(node);
  const least = framedHere(node) ? titleWidth(node, pen, s) + 2 * padOf(node).side : 0;
  const add = ([w, h]) => [Math.max(w + 2 * pad.side, least), h + pad.top + pad.bottom];
  const [w, h] = add([content.w, content.h]);
  return { w, h, min: add(content.min), max: add(content.max) };
}

function titleWidth(node, pen, s) {
  const style = { size: titleSize(node) };
  return Math.max(pen.measure(s.label ?? '', style), widestWords(pen, node, 'label', style));
}

function sizeAsBox(node, pen, s) {
  const size = foldedSize(node);
  const look = boxSize({ size });
  const words = pen.measure(s.label, { size: PX[size], weight: 700 });
  return { w: Math.max(look.least, words + 2 * look.pad), h: Math.max(170, look.high) };
}

/** Folded, the things in it are small, and all in its middle. */
export const placeFolded = (s) =>
  s.kids.map((kid) => {
    const k = Math.min(0.5, 100 / kid.h);
    const w = kid.w * k;
    const h = kid.h * k;
    return { x: s.w / 2 - w / 2, y: s.h / 2 - h / 2, w, h, k };
  });

export function drawFrame(node, pen, s) {
  if (!s.label) return;
  const corner = hugged(node, s.w, s.h);
  const there = amount(s.label);
  if (s.folded < 1) drawBorder(node, pen, s, corner, there);
  let mid = { x: 0, y: 0 };
  if (s.folded > 0)
    pen.group({ alpha: s.folded }, () => {
      mid = panel(pen, s);
    });
  // of a frame that comes: when its things have made room for it
  pen.group({ alpha: clamp((there - 0.76) / 0.24) }, () =>
    drawFrameTitle(node, pen, s, corner, mid),
  );
}

/** A frame in a frame has the other tone, and a line that is seen. One that is over is an outline, like a box that is a ghost. */
function drawBorder(node, pen, s, [x, y, w, h], there) {
  const deep = frameDepth(node);
  const other = 1 - Math.abs(1 - (deep % 2));
  const within = clamp(deep);
  if (s.ghost > 0)
    pen.group({ alpha: clamp(there * 2) * s.ghost }, () =>
      pen.rect(x + 2, y + 2, w - 4, h - 4, {
        stroke: s.hue ? s.tone.rim : 'faint',
        width: 'normal',
        radius: 'xl',
        dash: true,
      }),
    );
  if (s.ghost >= 1) return;
  const stroke = within ? ['line', 'rim', within] : 'line';
  pen.group({ alpha: clamp(there * 2) * (1 - s.ghost) }, () =>
    pen.rect(x, y, w, h, {
      fill: other ? ['sunk', 'ground', other] : 'sunk',
      stroke: s.hue ? s.tone.rim : stroke,
      width: mix(WIDTH.thin, WIDTH.normal, within),
      radius: 'xl',
    }),
  );
}

/** How many titled frames this one stands in, counted while they come and go: 0, 1, 1.4. */
function frameDepth(node) {
  const { t } = clock;
  const depthIn = (home) => {
    let n = 0;
    for (let up = home?.parent; up; up = up.homes.findLast((h) => h.t <= t)?.parent)
      if (up.def.layout) n += amount(up.read().label) * (1 - clamp(up.read().folded ?? 0));
    return n;
  };
  const i = node.homes.findLastIndex((h) => h.t <= t);
  const home = node.homes[i];
  const before = node.homes[i - 1];
  const isMoving = home?.d && t < home.t + home.d && before;
  if (!isMoving) return depthIn(home);
  return mix(depthIn(before), depthIn(home), travel(clamp((t - home.t) / home.d)));
}

/** The title is in its corner before the things in the frame come, and leaves it for the middle of the box when they are gone. */
function drawFrameTitle(node, pen, s, [x, y], mid) {
  const label = titleShown(s.label);
  const px = titlePx(node);
  const isFolding = s.folded > 0;
  const toMiddle = smooth(clamp((s.folded - 0.45) / 0.55));
  const ink = s.hue || !(s.ghost > 0) ? s.ink : [s.ink, 'muted', s.ghost];
  const style = {
    size: mix(px, isFolding ? PX[foldedSize(node)] : px, toMiddle),
    weight: mix(600, 700, toMiddle),
    fill: isFolding ? [ink, s.tone.text, s.folded] : ink,
  };
  const half = toMiddle > 0 ? pen.measure(label, style) / 2 : 0;
  drawTitle(
    pen,
    label,
    mix(x + padOf(node).side, mid.x - half, toMiddle),
    mix(y + titleMiddle(node, px), mid.y, toMiddle),
    style,
  );
}

/** While a title comes or goes, the words there are. */
function titleShown(label) {
  if (!(label instanceof Swap)) return label;
  if (!amount(label.from)) return label.to;
  return amount(label.to) ? label : label.from;
}

/** A title, also while it becomes another one: the words with which both begin stay as they are, and behind them the old ones go before the new ones come. */
function drawTitle(pen, label, x, y, style) {
  if (!(label instanceof Swap) || typeof label.from !== 'string' || typeof label.to !== 'string') {
    pen.text(label, x, y, style);
    return;
  }
  const { from, to, p } = label;
  const n = sameStart(from, to);
  const start = from.slice(0, n);
  if (n) pen.text(start, x, y, style);
  const drawRest = (words, alpha) => {
    if (alpha > 0 && words.length > n)
      pen.group({ alpha }, () =>
        pen.text(words.slice(n), x + (n && pen.measure(start, style)), y, style),
      );
  };
  drawRest(from, 1 - 2 * p);
  drawRest(to, 2 * p - 1);
}

/** With how many letters both begin, in whole words. */
function sameStart(a, b) {
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  const isInWord = [a, b].some((s) => /\w/.test(s[n] ?? ''));
  return isInWord ? a.lastIndexOf(' ', n - 1) + 1 : n;
}
