// Verbs of the board that make a shape on it.
import { problem } from '../../part/index.js';
import { quote } from '../../problems.js';
import { circle } from './circle.js';
import { makeOnBoard } from './kind.js';
import { polygon, rect, sector, segment, tiles, words } from './kinds.js';
import { boundsOf, isPoint, middleOf } from './points.js';

const PLACE_HELP =
  'a place is [x, y] in units, with y upwards: { at: [2, 0] } is where its middle stands, { corner: [0, 0] } its lower left corner';

function areNumbers(list, what) {
  const isNumber = (v) => Number.isFinite(v) || typeof v === 'function' || v?.isValue;
  const wrong = list.findIndex((v) => !isNumber(v));
  if (wrong < 0) return true;
  problem(
    `${what} needs numbers, not ${quote(list[wrong])}`,
    'sizes are in units: circle(1), rect(3, 1)',
  );
  return false;
}

/** Points anywhere: the middle of their box is where the shape stands. */
function centredPose(points) {
  const at = middleOf(boundsOf(points));
  return { points: points.map(([x, y]) => [x - at[0], y - at[1]]), at };
}

// what is drawn instead of a polygon or a segment that cannot be read
const TRIANGLE = [
  [0, 0],
  [1, 0],
  [0, 1],
];
const UNIT_LINE = [
  [0, 0],
  [1, 0],
];

const isHeight = (v) => Number.isInteger(v) && v >= 0;

export const makingVerbs = {
  circle(r = 1, options) {
    return makeOnBoard(this, circle, { r: areNumbers([r], 'circle()') ? r : 1, ...options });
  },
  square(a = 1, options) {
    const size = areNumbers([a], 'square()') ? { w: a, h: a } : {};
    return makeOnBoard(this, rect, { ...size, ...options });
  },
  rect(w = 1, h = 1, options) {
    const size = areNumbers([w, h], 'rect()') ? { w, h } : {};
    return makeOnBoard(this, rect, { ...size, ...options });
  },
  polygon(points, options) {
    const isGood = Array.isArray(points) && points.length >= 3 && points.every(isPoint);
    if (!isGood) {
      problem('a polygon needs three points or more', 'polygon([[0, 0], [4, 0], [0, 3]])');
    }
    return makeOnBoard(this, polygon, { ...centredPose(isGood ? points : TRIANGLE), ...options });
  },
  segment(from, to, options) {
    const isGood = isPoint(from) && isPoint(to);
    if (!isGood) problem('a segment goes from one place to another', 'segment([0, 0], [1, 0])');
    return makeOnBoard(this, segment, {
      ...centredPose(isGood ? [from, to] : UNIT_LINE),
      ...options,
    });
  },
  sector(r = 1, from = 0, to = 90, options) {
    const isGood = areNumbers([r, from, to], 'sector()');
    return makeOnBoard(this, sector, isGood ? { r, from, to_: to, ...options } : {});
  },
  tiles(heights, options) {
    const isGood = Array.isArray(heights) && heights.length > 0 && heights.every(isHeight);
    if (!isGood) problem('tiles need the height of every column', 'tiles([1, 2, 3])');
    return makeOnBoard(this, tiles, {
      heights: isGood ? heights : [1],
      ...(!options?.at && { corner: [0, 0] }),
      ...options,
    });
  },
  write(text, at, { size, ...options } = {}) {
    if (!isPoint(at)) problem(`write(${quote(text)}) needs a place`, PLACE_HELP);
    const node = makeOnBoard(this, words, { at: isPoint(at) ? at : [0, 0], ...options });
    const { tracks } = node.sideNode('center');
    tracks.text.first = text?.isValue ? () => text.now : text;
    if (typeof text === 'string') node.tracks.name.first = text;
    if (size) tracks.big.first = size;
    return node;
  },
};
