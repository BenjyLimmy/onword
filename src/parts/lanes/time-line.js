// The line of time under the rows, and the line of the present through them.

import { clamp } from '../../part/index.js';
import { withUnit } from '../shared/numbers.js';
import { END_PX } from './lane.js';

/** For the time under the rows. */
export const FOOT_PX = 78;

const NUMBER_STYLE = { size: 40, weight: 500, align: 'center', fill: 'muted' };
const STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
const STEPS_OF_SECONDS = [1, 2, 5, 10, 20, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200];
/** So many steps at most. */
const MOST_STEPS = 9;

/** `left`: where the time begins. */
export function drawTime(pen, s, left) {
  const y = s.h - FOOT_PX + 6;
  const wide = s.w - left - END_PX;
  const xOf = (v) => left + ((v - s.from) / (s.to - s.from)) * wide;
  pen.line(left, y, s.w - END_PX, y, { stroke: 'muted', width: 'thin' });
  drawNumbers(pen, s, left, y, xOf);
  const hasPresent = s.now !== undefined && s.now !== null && s.now >= s.from && s.now <= s.to;
  if (hasPresent) drawPresent(pen, xOf(s.now), y);
}

function drawNumbers(pen, s, left, y, xOf) {
  const done = new Set();
  for (const { step, alpha } of stepsNow(s))
    for (let v = Math.ceil(s.from / step) * step; v <= s.to + 1e-6; v += step) {
      if (done.has(v)) continue;
      done.add(v);
      const words = timeWords(v, step, s.unit);
      const half = pen.measure(words, NUMBER_STYLE) / 2;
      const x = xOf(v);
      const middle = clamp(x, left + (v === s.from ? half : 0), s.w - half);
      pen.group({ alpha }, () => {
        pen.line(x, y, x, y + 12, { stroke: 'muted', width: 'thin' });
        pen.text(words, middle, y + 42, NUMBER_STYLE);
      });
    }
}

/** The step from number to number, and the finer one before it as long as that fits: while it zooms the finer numbers go before they are too many. */
function stepsNow({ from, to, unit }) {
  const span = to - from;
  const all = [...(unit === 's' ? STEPS_OF_SECONDS : STEPS)];
  // past the longest: 2, 5 and 10 times as long, and so on
  for (let longest = all.at(-1); span / all.at(-1) > MOST_STEPS; longest *= 10)
    all.push(2 * longest, 5 * longest, 10 * longest);
  const i = all.findIndex((step) => span / step <= MOST_STEPS);
  const steps = [{ step: all[i], alpha: 1 }];
  if (i) steps.push({ step: all[i - 1], alpha: clamp((9.4 - span / all[i - 1]) / 0.4) });
  return steps.filter(({ alpha }) => alpha > 0);
}

function timeWords(v, step, unit) {
  if (!unit) return `${v}`;
  const isMinutes = v && unit === 's' && step % 60 === 0;
  return isMinutes ? `${v / 60} min` : withUnit(`${v}`, unit);
}

function drawPresent(pen, x, y) {
  pen.line(x, 0, x, y, { stroke: 'ink', width: 'normal' });
  const pointer = [
    [x - 11, y + 16],
    [x + 11, y + 16],
    [x, y + 2],
  ];
  pen.poly(pointer, { closed: true, fill: 'ink' });
}
