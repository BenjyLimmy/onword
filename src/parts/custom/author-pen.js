// The pen of an author: a wrong style is told, every stroke may be pale, a turn is in degrees, and
// text has its middle where circles, icons and formulas have theirs.
import { WIDTH } from '../../draw/index.js';
import { clamp, isOptions, mix, Node, rig, smooth } from '../../part/index.js';
import { quote } from '../../problems.js';
import { writeMaths } from '../shared/maths-words.js';
import { HEAD } from '../shared/way-drawing.js';
import { lengthOf } from '../shared/way-geometry.js';
import { watched } from './reads.js';

/** The pen inside turns in whole turns. */
const DEGREES = 360;
const PAINT = ['fill', 'stroke', 'width', 'dash', 'upTo', 'cap', 'alpha'];
const LINE = [...PAINT, 'closed', 'smooth', 'radius'];
const WORDS = ['size', 'fill', 'align', 'halo', 'alpha'];
/** The place of the style among the arguments, and what it may hold. */
export const STYLES = {
  rect: { at: 4, may: [...PAINT, 'radius'] },
  circle: { at: 3, may: [...PAINT, 'fade'] },
  line: { at: 4, may: PAINT },
  poly: { at: 1, may: LINE },
  path: { at: 1, may: PAINT },
  arrow: { at: 1, may: [...LINE, 'head'] },
  icon: { at: 4, may: ['stroke', 'fill', 'upTo', 'alpha'] },
  text: {
    at: 3,
    may: [
      'size',
      'weight',
      'font',
      'fill',
      'align',
      'base',
      'digits',
      'halo',
      'upTo',
      'alpha',
      'fit',
    ],
  },
  write: { at: 3, may: WORDS },
  part: { at: 3, may: ['scale', 'rotate', 'alpha', 'copy'] },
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

/**
 * A line with a named width, or without one, stays as thin as it was under a close camera. Words and
 * a width in px grow with the drawing.
 */
function withThinLines(given, name, near) {
  const { at, may } = STYLES[name];
  const style = given[at];
  const px = may.includes('width') && WIDTH[style?.width ?? 'normal'];
  return near === 1 || !px ? style : { ...style, width: px / near };
}

/** An arrow too short for its own head would be a dot. */
function hasRoomForHead(points, { upTo, head, width }) {
  if (upTo === undefined || head === 'none') return true;
  const px = WIDTH[width] ?? (Number.isFinite(width) ? width : WIDTH.normal);
  return lengthOf(points) * clamp(upTo) >= HEAD * px;
}

function drawWith(pen, own, name, given) {
  if (name === 'part' && isOptions(given[1])) given.splice(1, 0, undefined, undefined);
  const { at, may } = STYLES[name];
  const wrong = Object.keys(given[at] ?? {}).find((key) => !may.includes(key));
  if (wrong) throw new Error(`pen: ${name}() has no style '${wrong}'; there is: ${may.join(', ')}`);
  const style = withThinLines(given, name, pen.nearness ?? 1);
  given[at] = style;
  if (style?.rotate) given[at] = { ...style, rotate: style.rotate / DEGREES };
  if (name === 'text') given[at] = { align: 'center', ...style };
  const inner = INNER[name];
  if (inner) {
    const draw = given[inner];
    given[inner] = () => draw(own);
  }
  if (name === 'arrow' && style && !hasRoomForHead(given[0], style)) return own;

  const run = () => drawIt(pen, name, given);
  let width;
  // the pen fades what its own calls draw; a formula and a part are not among them
  if ((name !== 'write' && name !== 'part') || style?.alpha === undefined) {
    width = run();
  } else {
    given[at] = { ...given[at], alpha: undefined };
    pen.group({ alpha: clamp(style.alpha) }, () => {
      width = run();
    });
  }
  return givesWidth(name) ? (width ?? 0) : own;
}

function drawIt(pen, name, given) {
  if (name === 'write') return writeMaths(pen, ...given);
  if (name === 'part') return drawPart(pen, ...given);
  return pen[name](...given);
}

/**
 * Draws a real part of the picture with its middle at x, y, or where it stands. The part itself is
 * not drawn meanwhile, unless this is a copy of it.
 */
function drawPart(pen, node, x, y, { scale = 1, rotate = 0, copy = false } = {}) {
  const { film } = rig;
  if (!(node instanceof Node)) {
    throw new Error(`pen: part() draws a part of the film, not ${quote(node)}`);
  }
  if (!pen.drawing) return;
  if (!film.place(node).k) {
    node.wantedBy = pen.drawing;
    return;
  }
  const alpha = film.presence(node);
  const stands = film.local(node, pen.drawing);
  const { w, h, k } = film.place(node);
  // a drawing that stays where it is on the screen takes its parts along: they do not grow under the camera
  const isKept = film.isDocked(pen.drawing) && !film.isDocked(node);
  const nearness = isKept ? film.nearness(node) / film.nearness(pen.drawing) : 1;
  const own = (k / film.place(pen.drawing).k / nearness) * scale;
  const middle = { x: x ?? stands.x + stands.w / 2, y: y ?? stands.y + stands.h / 2 };
  if (!copy) film.takeOver(node);
  pen.group({ ...middle, rotate, alpha }, () =>
    film.drawAs(node, { x: (-w * own) / 2, y: (-h * own) / 2, w, h, k: own }),
  );
}

const NOWHERE = { x: 0, y: 0, w: 0, h: 0, a: 0 };

/** Draws a picture of the author's with everything that `s` and the pen have for it. */
export function drawPicture(node, { draw }, pen, s) {
  const { film } = rig;
  // before the picture is laid out nothing stands anywhere
  s.of ??= (part) => film.local?.(part, node) ?? NOWHERE;
  const { drawing, nearness } = pen;
  pen.drawing = node;
  pen.nearness = film.nearness?.(node) ?? 1;
  try {
    draw.call(node, authorPen(pen), watched(node, s), TOOLS);
  } finally {
    Object.assign(pen, { drawing, nearness });
  }
}

const pens = new WeakMap();

function authorPen(pen) {
  if (pens.has(pen)) return pens.get(pen);
  const own = Object.create(pen);
  for (const name of Object.keys(STYLES)) own[name] = (...given) => drawWith(pen, own, name, given);
  pens.set(pen, own);
  return own;
}
