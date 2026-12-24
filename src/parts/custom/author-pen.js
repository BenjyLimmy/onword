// The pen of an author: a wrong style is told, every stroke may be pale, a turn is in degrees, and
// text has its middle where circles, icons and formulas have theirs.
import { WIDTH } from '../../draw/index.js';
import { clamp, mix, smooth } from '../../part/index.js';
import { writeMaths } from '../shared/maths-words.js';
import { HEAD } from '../shared/way-drawing.js';
import { lengthOf } from '../shared/way-geometry.js';

/** The pen inside turns in whole turns. */
const DEGREES = 360;
const PAINT = ['fill', 'stroke', 'width', 'dash', 'upTo', 'cap', 'alpha'];
const LINE = [...PAINT, 'closed', 'smooth', 'radius'];
const WORDS = ['size', 'fill', 'align', 'halo', 'alpha'];
/** The place of the style among the arguments, and what it may hold. */
const STYLES = {
  rect: { at: 4, may: [...PAINT, 'radius'] },
  circle: { at: 3, may: PAINT },
  line: { at: 4, may: PAINT },
  poly: { at: 1, may: LINE },
  path: { at: 1, may: PAINT },
  arrow: { at: 1, may: [...LINE, 'head'] },
  icon: { at: 4, may: ['stroke', 'fill', 'upTo', 'alpha'] },
  text: {
    at: 3,
    may: ['size', 'weight', 'font', 'fill', 'align', 'base', 'digits', 'halo', 'upTo', 'alpha'],
  },
  write: { at: 3, may: WORDS },
  group: { at: 0, may: ['x', 'y', 'cx', 'cy', 'scale', 'rotate', 'alpha', 'quiet', 'scope'] },
  clip: { at: 5, may: ['radius'] },
};
/** The place of the function among the arguments of what draws inside of it. */
export const INNER = { group: 1, clip: 4 };
/** These give the width of what they write, all others the pen. */
export const givesWidth = (name) => name === 'text' || name === 'write';

/**
 * What a drawing is given beside the pen. ease(x, a, b): 0 before a, 1 after b, softly in between.
 */
export const TOOLS = {
  ease: (x, a = 0, b = 1) => smooth(clamp((x - a) / (b - a))),
  mix,
};

/** An arrow too short for its own head would be a dot. */
function hasRoomForHead(points, { upTo, head, width }) {
  if (upTo === undefined || head === 'none') return true;
  const px = WIDTH[width] ?? (Number.isFinite(width) ? width : WIDTH.normal);
  return lengthOf(points) * clamp(upTo) >= HEAD * px;
}

function drawWith(pen, own, name, given) {
  const { at, may } = STYLES[name];
  const style = given[at];
  const wrong = style && Object.keys(style).find((key) => !may.includes(key));
  if (wrong) throw new Error(`pen: ${name}() has no style '${wrong}'; there is: ${may.join(', ')}`);
  if (style?.rotate) given[at] = { ...style, rotate: style.rotate / DEGREES };
  if (name === 'text') given[at] = { align: 'center', ...style };
  const inner = INNER[name];
  if (inner) {
    const draw = given[inner];
    given[inner] = () => draw(own);
  }
  if (name === 'arrow' && style && !hasRoomForHead(given[0], style)) return own;

  const run = () => (name === 'write' ? writeMaths(pen, ...given) : pen[name](...given));
  let width;
  if (name === 'group' || style?.alpha === undefined) {
    width = run();
  } else {
    given[at] = { ...given[at], alpha: undefined };
    pen.group({ alpha: clamp(style.alpha) }, () => {
      width = run();
    });
  }
  return givesWidth(name) ? (width ?? 0) : own;
}

const pens = new WeakMap();

export function authorPen(pen) {
  if (pens.has(pen)) return pens.get(pen);
  const own = Object.create(pen);
  for (const name of Object.keys(STYLES)) own[name] = (...given) => drawWith(pen, own, name, given);
  pens.set(pen, own);
  return own;
}
