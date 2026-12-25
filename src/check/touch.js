// Words that cannot be read at a moment: crossed by a stroke of another thing, or covered by one. Inside a part as well as between parts.
import { boundsOf, hasLetters, isSolid, itemsOf, shareIn } from './drawn-items.js';
import { lengthIn, strokes } from './strokes.js';
import { isInside, nearest } from './where.js';

const VISIBLE = 0.3;
const CROSSES = 0.4; // of the size of the letters: so much of a line in them, in px

/** The words that are drawn with a rim of the ground's colour: a line under them does not touch them. */
export function rimmed(list) {
  return list.flatMap(([letter, ...rest]) => {
    if (letter === 'h') return [rest[0]];
    if (letter === 'k') return rimmed(rest[5]);
    return letter === 'g' ? rimmed(rest[10]) : [];
  });
}

/** Everything that can be read or can be in its way, each with its place in the order of drawing. */
function sorted(drawn) {
  const words = [];
  const lines = [];
  const solids = [];
  for (const [order, entry] of drawn.entries()) {
    const { node, op, alpha, window } = entry;
    if (!op || alpha < VISIBLE) continue;
    const rims = rimmed([op]);
    for (const [index, item] of itemsOf(entry).entries()) {
      if (isSolid(item)) {
        solids.push({ ...item, node, order, index });
      } else if (item.kind === 'text' && item.alpha > 0.5 && hasLetters(item.text)) {
        words.push({ ...item, node, order, index, hasRim: rims.includes(item.text) });
      }
    }
    for (const stroke of strokes([op], window)) {
      if (stroke.alpha > VISIBLE) lines.push({ ...stroke, node, order });
    }
  }
  return { words, lines, solids };
}

/** The part of a word's box in which its letters are: [x0, y0, x1, y1]. */
function coreOf({ x0, y0, x1, y1 }) {
  const height = y1 - y0;
  return [x0 + 2, y0 + height * 0.24, x1 - 2, y1 - height * 0.3];
}

/** A label, or a word in a drawing of the film's own: nobody else has looked at what its own part draws there. */
const isLoose = ({ node, text }) =>
  node.tracks.label?.target?.() === text || node.def?.name === 'custom';

function crossedBy(word, core, { lines, solids }) {
  const [x0, y0, x1, y1] = core;
  const isHidden = (from, to) =>
    solids.some((s) => s.order > from && s.order <= to && shareIn(s, { x0, y0, x1, y1 }) > 0.9);
  const loose = isLoose(word);
  return lines.filter((line) => {
    if (line.node === word.node && !loose) return false;
    if (line.order > word.order) {
      if (isHidden(line.order, Infinity)) return false;
    } else if (word.hasRim || isHidden(line.order, word.order)) {
      return false;
    }
    const [cx0, cy0, cx1, cy1] = line.cut ?? core;
    const box = [Math.max(x0, cx0), Math.max(y0, cy0), Math.min(x1, cx1), Math.min(y1, cy1)];
    return box[2] > box[0] && box[3] > box[1] && lengthIn(line.points, box) > CROSSES * word.size;
  });
}

/** Whether a thing stands at a named place of a drawing: then it is no piece of the drawing. */
const isSeated = (node) => nearest(node, (n) => n.def?.isSeat) !== null;

const coveredBy = (word, solids) =>
  solids.filter(
    (solid) =>
      solid.order > word.order &&
      (!isInside(solid.node, word.node) || isSeated(solid.node)) &&
      solid.node !== word.node &&
      shareIn(solid, word) > 0.2,
  );

/** What a drawing of the film's own draws over its own words, but for words that it covers as a whole. */
const paintedOver = (word, solids) =>
  solids.filter(({ kind, node, order, index, ...box }) => {
    if (word.node.def?.name !== 'custom' || kind !== 'rect') return false;
    if (node !== word.node || order !== word.order || index < word.index) return false;
    const share = shareIn(box, word);
    return share > 0.2 && share < 0.9;
  });

function ringedBy(word, core, rings) {
  const isOn = (node) => isInside(word.node, node) || isInside(node, word.node);
  return rings.filter(({ node, box: [x0, y0, x1, y1] }) => {
    if (isOn(node) || node.nodes?.some(isOn)) return false;
    const ring = [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
      [x0, y0],
    ];
    return lengthIn(ring, core) > CROSSES * word.size;
  });
}

/**
 * @param drawn  film.drawn(t) without what moves
 * @param rings  [{ node, box }] the marks at this moment
 * @returns {{ word, by, how: 'crossed' | 'covered' | 'painted' | 'ringed' }[]}
 */
export function touches(drawn, rings = []) {
  const all = sorted(drawn);
  return all.words.flatMap((word) => {
    const core = coreOf(word);
    const found = (list, how) => list.map(({ node }) => ({ word, by: node, how }));
    return [
      ...found(crossedBy(word, core, all), 'crossed'),
      ...found(coveredBy(word, all.solids), 'covered'),
      ...found(paintedOver(word, all.solids).slice(0, 1), 'painted'),
      ...found(ringedBy(word, core, rings), 'ringed'),
    ];
  });
}

/** The box round everything that these entries draw, or null. */
export function around(drawn) {
  const items = drawn.flatMap(itemsOf).filter((item) => item.alpha > 0.5);
  return items.length ? boundsOf(items) : null;
}
