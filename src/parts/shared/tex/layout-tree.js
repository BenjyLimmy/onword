// What a node of the layout tree holds, and where.

import { NAME } from '../../../project.js';
import { letterWidth, textWidth } from './letter-widths.js';
import { isOutline, readOutline } from './stretched-outlines.js';
import { ems, hasAnyClass, hasClass, SvgNode, SymbolNode } from './tree-nodes.js';

/** What KaTeX calls size1 to size11, in em. */
const SIZE_SCALES = [0, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.44, 1.728, 2.074, 2.488];
const FONTS = {
  mathnormal: 'math.italic',
  mathit: 'math.italic',
  textit: 'math.italic',
  boldsymbol: 'math.bold',
  mathbf: 'math.bold',
  textbf: 'math.bold',
  amsrm: 'math.ams',
  mathbb: 'math.ams',
  textbb: 'math.ams',
  'small-op': 'math.1',
  'large-op': 'math.2',
};
const MISSING_FONTS = [
  'mathcal',
  'mathfrak',
  'textfrak',
  'mathscr',
  'textscr',
  'mathsf',
  'textsf',
  'mathtt',
  'texttt',
];
const LINES = ['frac-line', 'overline-line', 'underline-line', 'hline'];
const STRETCHED = [...LINES, 'hide-tail', 'stretchy'];
const NULL_DELIMITER_EM = 0.12;
/** A root's index hangs over the root sign. */
const ROOT_IN_EM = 0.2777777778;
const ROOT_BACK_EM = 0.5555555556;
const PADDING_EM = { 'cancel-pad': 0.2, boxpad: 0.3, 'x-arrow-pad': 0.5 };

/** Moves items that nobody else holds yet. */
export function shifted(items, dx, dy) {
  for (const item of items) {
    item.x += dx;
    item.y += dy;
  }
  return items;
}

/**
 * { w, items }: what a node holds, from its left end and its baseline, in em
 * of the whole formula. `view` is what it stands in: { size, hue, font, slot,
 * fill, branch }. `fill` is the width it may stretch to, `branch` its place
 * in the structure, a letter for each fork: over, under, down, sup, root.
 */
export function readNode(node, view) {
  if (node instanceof SymbolNode) return readSymbol(node, view);
  if (node.children === undefined) return { w: 0, items: [] };
  const inner = viewInside(node, view);
  if (hasAnyClass(node, ['strut', 'pstrut', 'vlist-s'])) return { w: 0, items: [] };
  if (hasClass(node, 'nulldelimiter')) return { w: NULL_DELIMITER_EM * inner.size, items: [] };
  if (hasClass(node, 'vlist-t')) return readStack(node, inner);
  if (hasAnyClass(node, LINES)) {
    return barOf(inner, {
      y: -node.height * inner.size,
      w: inner.fill,
      h: node.height * inner.size,
    });
  }
  if (hasClass(node, 'rule')) return readRule(node, inner);
  if (isOutline(node)) return readOutline(node, inner);
  return readRow(node, inner);
}

function readSymbol({ text, classes, style = {}, width, italic, height, depth }, view) {
  if (text === '\u200b') return { w: 0, items: [] };
  const { size } = view;
  const missing = classes.find((name) => MISSING_FONTS.includes(name));
  if (missing) throw new Error(`${NAME} has no letters for \\${missing}`);
  const font = classes.reduce((found, name) => FONTS[name] ?? found, view.font ?? 'math');
  const own = text.length > 1 ? textWidth(text, font) : width || letterWidth(text, font);
  const glyph = {
    kind: 'glyph',
    sign: text,
    font,
    size,
    x: 0,
    y: ems(style.top) * size,
    w: own * size,
    asc: height * size,
    desc: depth * size,
    hue: style.color ?? view.hue,
    branch: view.branch,
    slot: view.slot,
    role: classes.find((name) => /^m(ord|bin|rel|open|close|punct|op|inner)$/.test(name)) ?? '',
  };
  return { w: (own + italic) * size + ems(style.marginRight) * size, items: [glyph] };
}

/** The view that the classes and the style of a node give to its children. */
function viewInside(node, view) {
  const inner = { ...view, hue: node.style?.color ?? view.hue };
  for (const name of node.classes ?? []) {
    if (name.startsWith('slot-')) inner.slot = name.slice(5);
    const delimiter =
      name.match(/^delim-size([14])$/) ??
      (hasClass(node, 'delimsizing') ? name.match(/^size([1-4])$/) : null);
    inner.font = delimiter ? `math.${delimiter[1]}` : (FONTS[name] ?? inner.font);
  }
  if (hasAnyClass(node, ['sizing', 'fontsize-ensurer'])) {
    const scaleOf = (word) => {
      const name = node.classes.find((x) => x.startsWith(word) && /\d+$/.test(x));
      return SIZE_SCALES[Number(name.slice(word.length))];
    };
    inner.size *= scaleOf('size') / scaleOf('reset-size');
  }
  return inner;
}

const barOf = ({ size, hue, branch }, { y, w, h }) => ({
  w,
  items: [{ kind: 'bar', x: 0, y, w, h, size, hue, branch }],
});

function readRule({ style }, view) {
  const { size } = view;
  return barOf(view, {
    y: -(ems(style.bottom) + ems(style.borderTopWidth)) * size,
    w: ems(style.borderRightWidth) * size,
    h: ems(style.borderTopWidth) * size,
  });
}

/** Things side by side. */
function readRow(node, view) {
  const { size } = view;
  const { style = {} } = node;
  const isRoot = hasClass(node, 'root');
  const padded = Object.keys(PADDING_EM).find((name) => hasClass(node, name));
  const padding = PADDING_EM[padded] ?? 0;
  const from = (ems(style.paddingLeft) + ems(style.marginLeft) + padding) * size;
  const y = ems(style.top) * size;
  const items = [];
  let x = from;
  if (isRoot) x += ROOT_IN_EM * size;
  for (const child of node.children) {
    if (child instanceof SvgNode) continue;
    const box = readNode(child, isRoot ? { ...view, branch: `${view.branch}r` } : view);
    items.push(...shifted(box.items, x + ems(child.style?.left) * size, y));
    x += box.w;
  }
  if (isRoot) x -= ROOT_BACK_EM * size;
  x += (ems(style.marginRight) + padding) * size;
  if (hasClass(node, 'mspace') || style.width) {
    x = from + (ems(style.width) || ems(style.marginRight)) * size;
  }
  if (hasClass(node, 'llap')) return { w: 0, items: shifted(items, -x, 0) };
  if (hasClass(node, 'clap')) return { w: 0, items: shifted(items, -x / 2, 0) };
  const isLoose =
    hasClass(node, 'rlap') || (hasClass(node, 'accent-body') && !hasClass(node, 'accent-full'));
  return { w: isLoose ? 0 : x, items };
}

/**
 * Things on top of each other: a fraction, what stands
 * up and down, limits, a root, a column of a matrix.
 */
function readStack(node, view) {
  const { size } = view;
  const { side, branch, order } = node.stackStyle ?? {};
  const isStrut = (child) => hasClass(child, 'pstrut');
  const rows = node.children[0].children[0].children
    .map((wrap) => ({ wrap, inner: wrap.children.find((child) => !isStrut(child)) }))
    .filter(({ inner }) => inner)
    .map(({ wrap, inner }, i, all) => {
      const own = view.branch + (branch ? branch(i, all.length) : '');
      const isStretched = hasAnyClass(inner, STRETCHED) || isOutline(inner);
      return {
        inner,
        box: isStretched ? null : readNode(inner, { ...view, branch: own, fill: undefined }),
        left: ems(wrap.style.marginLeft) * size,
        right: ems(wrap.style.marginRight) * size,
        y: (ems(wrap.style.top) + ems(wrap.children.find(isStrut)?.style.height)) * size,
      };
    });
  const widthOf = ({ box, inner, left, right }) => {
    const own = box ? box.w : (ems(inner.style?.minWidth) || ems(inner.style?.width)) * size;
    return own + left + right;
  };
  const w = Math.max(0, ...rows.map(widthOf));
  const lists = rows.map(({ box, inner, left, y }) => {
    // what stretches is read once the width of the others is known
    const { w: own, items } = box ?? readNode(inner, { ...view, fill: w });
    const indent = { center: (w - own) / 2, right: w - own }[side] ?? 0;
    return shifted(items, indent + left + ems(inner.style?.left) * size, y);
  });
  return { w, items: (order ? order(lists) : lists).flat() };
}

/**
 * How a stack is set and in which order it is read, told
 * by what it stands in. The tree has the lowest row first.
 */
function stackStyleIn(node) {
  if (hasClass(node, 'mfrac')) {
    return {
      side: 'center',
      branch(i, count) {
        if (i === 0) return 'u';
        return i === count - 1 ? 'o' : '';
      },
      order: (rows) => [...rows].reverse(),
    };
  }
  if (hasClass(node, 'msupsub')) {
    return { side: 'left', branch: (i, count) => (count > 1 && i === 0 ? 'd' : 's') };
  }
  if (hasClass(node, 'op-limits')) {
    return {
      side: 'center',
      branch: (i, count) => (count === 3 ? ['d', '', 's'][i] : ''),
      order: (rows) => (rows.length === 3 ? [rows[1], rows[0], rows[2]] : rows),
    };
  }
  if (hasAnyClass(node, ['accent', 'mover', 'munder', 'x-arrow', 'col-align-c'])) {
    return { side: 'center' };
  }
  return hasClass(node, 'col-align-r') ? { side: 'right' } : null;
}

/** Tells every stack in a tree how it is set. */
export function markStacks(node) {
  const stackStyle = stackStyleIn(node);
  for (const child of node.children ?? []) {
    if (stackStyle && hasClass(child, 'vlist-t')) child.stackStyle = stackStyle;
    markStacks(child);
  }
  return node;
}
