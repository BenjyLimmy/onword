// Draws a text on its way from one wording to the next.

import { clamp, mix, smooth } from '../../part/index.js';
import { remember } from './remember.js';
import { colourRuns, fillAt } from './text-colours.js';
import { letterOrigins, lettersMove } from './text-diff.js';

/** When what leaves is gone, what stays has moved and what is new comes in: shares of the change. */
function phasesOf(a, b, place) {
  const stays = new Set(letterOrigins(a, b));
  const leaves = [...a].some((c, i) => c.trim() && !stays.has(i));
  const begin = leaves ? 0.15 : 0;
  const out = leaves ? 0.3 : 0;
  return lettersMove(a, b, place)
    ? { out, begin, end: 0.72, in: 0.6 }
    : { out, begin, end: begin, in: out };
}

/** The stretches that move as one: { text, a, b } with their first letter's place in a and in b (or -1). */
function movingStretches(a, b, rowOf) {
  const from = letterOrigins(a, b);
  const kept = new Set(from);
  const sameRow = (src, i, first) => first === undefined || rowOf(src, i) === rowOf(src, first);
  const goesOn = (i, first) =>
    first === undefined ||
    (from[i] === from[i - 1] + 1 && sameRow(b, i, first) && sameRow(a, from[i], from[first]));

  const leaving = stretchesOf(a, (i, first) => !kept.has(i) && sameRow(a, i, first));
  const staying = stretchesOf(b, (i, first) => from[i] >= 0 && goesOn(i, first));
  const coming = stretchesOf(b, (i, first) => from[i] < 0 && sameRow(b, i, first));
  return [
    ...leaving.map(({ i, text }) => ({ text, a: i, b: -1 })),
    ...staying.map(({ i, text }) => ({ text, a: from[i], b: i })),
    ...coming.map(({ i, text }) => ({ text, a: -1, b: i })),
  ];
}

/** The runs of letters that belong together: `belongs(i, first)` asks for a letter behind `first`, or without it for one that begins a run. */
function stretchesOf(src, belongs) {
  const out = [];
  for (let i = 0; i < src.length; i++) {
    if (!belongs(i) || !src[i].trim()) continue;
    let end = i + 1;
    while (end < src.length && src[end] !== '\n' && belongs(end, i)) end++;
    out.push({ i, text: src.slice(i, end).trimEnd() });
    i = end - 1;
  }
  return out;
}

const planCache = new Map();

/**
 * One text on its way to the next. `place(s, i)` is where letter i of s stands: [x, y], y the middle of its row.
 * `ranges(s)` are its coloured stretches. What leaves goes first, what stays glides, what is new comes last.
 * Without a pen it only says how far it is.
 */
export function morph(pen, a, b, p, { place, rowOf, ranges = () => [], style = {}, key = '' }) {
  const { stretches, when } = remember(planCache, `${key}|${a}\u0000${b}`, () => ({
    stretches: movingStretches(a, b, rowOf),
    when: phasesOf(a, b, place),
  }));
  const progress = progressOf(p, when);
  if (!pen) return progress;
  const { out, move, come } = progress;
  const plain = style.fill ?? 'ink';
  const old = { ranges: ranges(a), at: (i) => place(a, i), alpha: out };
  const fresh = { ranges: ranges(b), at: (i) => place(b, i), alpha: come };
  const drawAt = ([x, y], text, colour) =>
    pen.text(colourRuns(text, colour), x, y, { ...style, align: 'left' });

  for (const { text, a: i, b: j } of stretches) {
    if (i >= 0 && j >= 0) {
      const [from, to] = [old.at(i), fresh.at(j)];
      const colour = (k) => [
        fillAt(old.ranges, i + k, plain),
        fillAt(fresh.ranges, j + k, plain),
        move,
      ];
      drawAt([mix(from[0], to[0], move), mix(from[1], to[1], move)], text, colour);
      continue;
    }
    const [side, first] = i < 0 ? [fresh, j] : [old, i];
    if (side.alpha <= 0) continue;
    const draw = () => drawAt(side.at(first), text, (k) => fillAt(side.ranges, first + k, plain));
    if (side.alpha < 1) pen.group({ alpha: side.alpha }, draw);
    else draw();
  }
  return progress;
}

/** How much of what leaves is still there, how far what stays has moved, and how much of what is new is there. */
function progressOf(p, when) {
  const out = 1 - clamp(p / (when.out || 0.001));
  const come = clamp((p - when.in) / (1 - when.in));
  if (when.end > when.begin)
    return { out, move: smooth(clamp((p - when.begin) / (when.end - when.begin))), come };
  return { out, move: p > 0 ? 1 : 0, come };
}
