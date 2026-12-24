// A thing that lies on another one is drawn as a clear sheet: its writing and its edges, no paper.
// What is the same at the same place in both is drawn once, so only what differs stands on itself.
import { inspect, runWidth } from '../draw/index.js';
import { clamp, clock } from '../time/index.js';
import { homeNow } from './homes.js';

/** Seconds in which the paper of a sheet goes when it sets out, and comes back at its place. */
const CLEARS_S = 0.18;
/** px between two places that are the same to an eye. */
const SAME_PX = 0.8;
/** The same for a letter and for a whole word, along the line, in shares of the size of the text. */
const LETTER_SLACK = 0.05;
const WORD_SLACK = 0.35;
/** The edge that a bar gets, in px, and the largest radius of what is a dot. */
const EDGE_PX = 3;
const DOT_PX = 20;
/** What is left of an area without an edge, such as the one under a curve. */
const FACE_LEFT = 0.4;
/** Room round a group for the width of its lines. */
const ROUND_PX = 12;
const PAPER = ['surface', 'sunk', 'ground', 'edge'];
/** Where a rectangle, a circle and a path hold their fill, and right behind it their line. */
const FILL_AT = { r: 6, c: 4, p: 2 };
const GROUP_LIST = 11;
const CLIP_LIST = 6;

/** How clear a thing is now, 0 to 1: it lies on another one, or is on its way there or back. */
export function clearness(node) {
  const i = homeNow(node);
  const home = node.homes[i];
  if (!home) return 0;
  if (home.on) return clamp((clock.t - home.t) / CLEARS_S);
  if (!node.homes[i - 1]?.on) return 0;
  return clamp((home.t + home.d - clock.t) / CLEARS_S);
}

/** What lies on this thing now, at rest. */
export const lyingOn = (node) =>
  [...node.ever].filter((x) => {
    const home = x.homes[homeNow(x)];
    return home?.on && home.parent === node && clock.t >= home.t + home.d;
  });

/** What was drawn already, as one group with this share of its strength. */
export function paler(ops, alpha) {
  const items = inspect(ops);
  const most = (side) => Math.max(...items.map((item) => item[side])) + ROUND_PX;
  const least = (side) => Math.min(...items.map((item) => item[side])) - ROUND_PX;
  const box = items.length ? [least('x0'), least('y0'), most('x1'), most('y1')] : [0, 0, 0, 0];
  return ['g', 0, 0, 1, 0, 0, 0, alpha, -1, 0, box, ops];
}

/** Takes the paper out of what was drawn, in place. */
export function clearPaper(ops) {
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    if (op[0] === 'g') clearPaper(op[GROUP_LIST]);
    else if (op[0] === 'k') clearPaper(op[CLIP_LIST]);
    else if (op[0] === 'h' || isPaper(op, ops[i + 1])) ops.splice(i--, 1);
    else if (FILL_AT[op[0]]) thinFace(ops, i);
  }
}

/** A face without an edge that has the colour of paper, or is the lower edge of the card after it. */
function isPaper(op, next) {
  const at = FILL_AT[op[0]];
  if (!at || op[at + 1]) return false;
  if (PAPER.includes(op[at])) return true;
  if (op[0] === 'r' && String(op[at]).endsWith('.soft')) return true; // behind a coloured word
  return op[0] === 'r' && next?.[0] === 'r' && !!next[at + 1] && next[3] === op[3];
}

/** A face with an edge keeps the edge; a bar gets one, an area is seen through. A dot stays. */
function thinFace(ops, i) {
  const op = ops[i];
  const at = FILL_AT[op[0]];
  if (op[at + 1]) op[at] = 0;
  else if (op[0] === 'r')
    ops[i] = op
      .with(at, 0)
      .with(at + 1, 'ink')
      .with(at + 2, EDGE_PX);
  else if (op[at] && !(op[0] === 'c' && op[3] < DOT_PX)) {
    ops[i] = paler([op], FACE_LEFT);
  }
}

/**
 * Leaves of `ops`, in place, only what is not drawn at the same place in `below` too. Gives how many
 * letters fell together, and how many there are.
 */
export function keepDifferent(ops, below) {
  const known = { letters: new Map(), words: [], shapes: [] };
  for (const item of inspect(below)) note(known, item);
  const count = { same: 0, all: 0 };
  strip(ops, known, count, (op) => inspect([op]));
  return count;
}

function note(known, item) {
  if (item.kind !== 'text') {
    known.shapes.push(item);
    return;
  }
  known.words.push(...wordsOf(item));
  for (const letter of lettersOf(item)) {
    if (!known.letters.has(letter.c)) known.letters.set(letter.c, []);
    known.letters.get(letter.c).push(letter);
  }
}

/** Each word of a text with its place in the frame. */
const wordsOf = (item) =>
  [...item.text.matchAll(/\S+/g)].map((m) => {
    const before = runWidth(item.text.slice(0, m.index), ...item.look);
    const scale = item.size / item.look[0];
    return { s: m[0], i: m.index, x: item.x0 + before * scale, y: item.y1, size: item.size };
  });

/** A word behind one that is a little wider stands a little further: it is the same word still. */
const isSameWord = (a, b) =>
  a.s === b.s &&
  Math.abs(a.x - b.x) < WORD_SLACK * a.size &&
  isNear(a.y, b.y) &&
  isNear(a.size, b.size);

/** Each letter of a text with its place in the frame. */
function* lettersOf({ text, x0, x1, y1, size, look }) {
  const whole = runWidth(text, ...look) || 1;
  for (let i = 0; i < text.length; i++) {
    if (!text[i].trim()) continue;
    const x = x0 + (runWidth(text.slice(0, i), ...look) / whole) * (x1 - x0);
    yield { c: text[i], i, x, y: y1, size };
  }
}

const isNear = (a, b) => Math.abs(a - b) < SAME_PX;
const isSameShape = (a) => (b) =>
  a.kind === b.kind &&
  a.text === b.text &&
  isNear(a.x0, b.x0) &&
  isNear(a.y0, b.y0) &&
  isNear(a.x1, b.x1) &&
  isNear(a.y1, b.y1) &&
  (a.kind !== 'path' || isSamePath(a, b));

const isSamePath = ({ middle: a }, { middle: b }) => isNear(a[0], b[0]) && isNear(a[1], b[1]);

/** `see(op)`: what inspect says of an op, with all the groups round it. */
function strip(ops, known, count, see) {
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    if (op[0] === 'g' || op[0] === 'k') {
      const at = op[0] === 'g' ? GROUP_LIST : CLIP_LIST;
      strip(op[at], known, count, (inner) => see(op.with(at, [inner])));
      continue;
    }
    const [item] = see(op);
    if (!item) continue;
    if (item.kind !== 'text') {
      if (known.shapes.some(isSameShape(item))) ops.splice(i--, 1);
      continue;
    }
    const rest = differentRuns(op, item, known, count);
    ops.splice(i, 1, ...rest);
    i += rest.length - 1;
  }
}

/** The letters of a text that nothing equal lies under, as texts of their own. */
function differentRuns(op, item, { letters, words }, count) {
  const isSame = new Array(op[1].length).fill(true); // a space
  const inSameWord = new Set();
  for (const word of wordsOf(item)) {
    if (words.some((other) => isSameWord(word, other)))
      for (let k = 0; k < word.s.length; k++) inSameWord.add(word.i + k);
  }
  for (const letter of lettersOf(item)) {
    const { c, i, x, y, size } = letter;
    const slack = Math.max(SAME_PX, LETTER_SLACK * size);
    isSame[i] =
      inSameWord.has(i) ||
      !!letters
        .get(c)
        ?.some((l) => Math.abs(l.x - x) < slack && isNear(l.y, y) && isNear(l.size, size));
    count.all++;
    count.same += isSame[i];
  }
  const runs = [];
  for (let i = 0; i < isSame.length; i++) {
    if (isSame[i]) continue;
    let end = i + 1;
    while (end < isSame.length && (!isSame[end] || !op[1][end].trim())) end++;
    const x = op[2] + runWidth(op[1].slice(0, i), ...item.look);
    runs.push(op.with(1, op[1].slice(i, end)).with(2, Math.round(x * 100) / 100));
    i = end - 1;
  }
  return runs;
}
