// Lines that run through the words of a full-screen drawing. There a drawing covers a drawing on purpose, so this is told and refuses nothing.
import { themes } from '../draw/index.js';
import { bare, lineOf, short } from '../problems.js';
import { hasLetters, isSolid, itemsOf, shareIn } from './drawn-items.js';
import { lengthIn, strokes } from './strokes.js';
import { rimmed } from './touch.js';
import { atTime } from './wording.js';

const VISIBLE = 0.5;
/** Of the size of the letters: so much of a line in them strikes them through, and a line so thick is a ground for them. */
const STRIKES = 0.6;
const THICK = 0.5;
/** Of a line to its ground: what is paler is scaffolding, such as a grid or the edge of a field. */
const LEAST_CONTRAST = 2.2;
/** So long a line stays there that does not only pass. */
const STAYS_S = 0.8;
const LOOK_EVERY_S = 1;

/** Every single thing of a display list in the order of drawing, each in the groups and windows that hold it. */
function oneByOne(op) {
  const [letter] = op;
  const inner = { g: 11, k: 6 }[letter];
  if (inner === undefined) return [op];
  return op[inner].flatMap(oneByOne).map((one) => op.with(inner, [one]));
}

/** Whether a thing out of oneByOne() is drawn at a slant: the box round it then holds much that it does not cover. */
function isTurned([letter, ...rest]) {
  if (letter === 'g') return rest[3] !== 0 || isTurned(rest[10][0]);
  return letter === 'k' && isTurned(rest[5][0]);
}

/** The light of a colour, from 0 to 1, or null for one that is mixed. */
function lightOf(name, theme) {
  const hex = themes[theme].colours[name] ?? name;
  const parts = /^#(..)(..)(..)$/.exec(hex)?.slice(1);
  if (!parts) return null;
  const [r, g, b] = parts.map((x) => (Number.parseInt(x, 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b, theme) {
  const [x, y] = [lightOf(a, theme), lightOf(b, theme)];
  if (x === null || y === null) return 1;
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const coreOf = ({ x0, y0, x1, y1 }) => {
  const height = y1 - y0;
  return { x0: x0 + 2, y0: y0 + height * 0.24, x1: x1 - 2, y1: y1 - height * 0.3 };
};

/** The words of a drawing through which one of its own lines runs. @returns {string[]} */
function struckIn(film, { op, window }) {
  const things = oneByOne(op).map((one) => ({
    item: itemsOf({ op: one, window })[0],
    lines: strokes([one], window),
    isTurned: isTurned(one),
  }));
  const rims = rimmed([op]);
  const solids = things.flatMap(({ item }, at) => (item && isSolid(item) ? [{ ...item, at }] : []));
  const isCovered = (box, from, to) =>
    solids.some((s) => s.at > from && s.at < to && shareIn(s, box) > 0.9);
  const isStruckBy = (word, at) => {
    const core = coreOf(word);
    const box = [core.x0, core.y0, core.x1, core.y1];
    return ({ item, lines }, other) => {
      if (!lines.length || !item || item.alpha < VISIBLE) return false;
      if (other < at && (rims.includes(word.text) || item.width > THICK * word.size)) return false;
      if (isCovered(core, other, other < at ? at : Infinity)) return false;
      const ground = solids.findLast((s) => s.at < other && shareIn(s, core) > 0.5)?.fill;
      if (contrast(item.stroke, ground ?? 'ground', film.theme) < LEAST_CONTRAST) return false;
      return lines.some((line) => lengthIn(line.points, box) > STRIKES * word.size);
    };
  };
  return things.flatMap(({ item, isTurned }, at) => {
    if (item?.kind !== 'text' || isTurned) return [];
    if (item.alpha < VISIBLE || !hasLetters(item.text)) return [];
    return things.some(isStruckBy(item, at)) ? [item.text] : [];
  });
}

/** @returns {{ line, t, text }[]} one for each drawing that fills the screen, with all its words that are struck through */
export function wordsStruckThrough(film) {
  if (!film.nodes.some(({ def }) => def.scene)) return [];
  const drawings = new Map();
  const struckAt = (node, t) => {
    const entry = film.seen(t).find((one) => one.node === node);
    return entry?.op && entry.alpha > VISIBLE ? struckIn(film, entry) : [];
  };
  for (let t = LOOK_EVERY_S / 2; t < film.duration; t += LOOK_EVERY_S) {
    for (const { node } of film.seen(t)) {
      if (!node.def.scene) continue;
      const known = drawings.get(node) ?? new Map();
      const words = struckAt(node, t).filter((word) => !known.has(word));
      if (!words.length) continue;
      const [before, after] = [struckAt(node, t - STAYS_S), struckAt(node, t + STAYS_S)];
      for (const word of words)
        if (before.includes(word) || after.includes(word)) known.set(word, t);
      drawings.set(node, known);
    }
  }
  return [...drawings]
    .filter(([, words]) => words.size)
    .map(([node, words]) => {
      const [[, t]] = words;
      const all = [...words.keys()].map((word) => `"${short(word)}"`);
      const more = all.length > 4 ? ` and ${all.length - 4} more` : '';
      return {
        line: lineOf(node.site),
        t,
        text: `a line of ${bare(node, film).replace(/^custom$/, 'the drawing')} runs through ${all.slice(0, 4).join(', ')}${more} ${atTime(t)}: write the words beside it, or give them halo: 'ground'`,
      };
    });
}
