// Roots, long arrows, braces and tall brackets: outlines in
// thousandths of an em, cut or stretched to their width.
import { ems, hasClass, LineNode, PathNode, SvgNode } from './tree-nodes.js';

/** The share of the width that each piece of a brace or an arrow has, [from, to]. */
const PIECES = {
  'brace-left': [0, 0.25],
  'halfarrow-left': [0, 0.25],
  'brace-center': [0.25, 0.75],
  'brace-right': [0.75, 1],
  'halfarrow-right': [0.5, 1],
};
const WHOLE = [0, 1];

/** Whether a node is an outline, or a few of them side by side (a brace has three). */
export const isOutline = (node) =>
  node.children?.some(
    (child) =>
      child instanceof SvgNode ||
      (/brace|halfarrow/.test(child.classes?.join()) && isOutline(child)),
  );

const svgIn = (node) =>
  node instanceof SvgNode ? node : node.children?.find((child) => child instanceof SvgNode);

function widthOf({ style = {} }, svg, { size, fill }) {
  const { width } = svg.attributes;
  // some are as wide as any formula could be, to be cut
  const isOwn = /em$/.test(width ?? '') && ems(width) < 100;
  const own = ems(style.width) * size || (isOwn ? ems(width) * size : 0);
  return own || Math.max(fill ?? 0, ems(style.minWidth) * size);
}

/** The ends of a line that crosses a box, given in percents of it. */
function crossingLine({ x1, y1, x2, y2 }, { w, h }) {
  const shareOf = (v, length) => (String(v).endsWith('%') ? (parseFloat(v) / 100) * length : 0);
  return { from: [shareOf(x1, w), shareOf(y1, h)], to: [shareOf(x2, w), shareOf(y2, h)] };
}

function pathOf(node, svg, piece, size) {
  const { viewBox = '0 0 0 0', height, preserveAspectRatio = '' } = svg.attributes;
  const [, , viewWidth, viewHeight] = viewBox.split(' ').map(Number);
  const cut = Object.keys(PIECES).find((name) => hasClass(piece, name));
  const [from, to] = PIECES[cut] ?? WHOLE;
  return {
    d: node.toMarkup().match(/d="([^"]*)"/)[1],
    unit: (ems(height) * size) / viewHeight || size / 1000,
    viewWidth,
    /** Which end keeps its shape, xMin, xMid or xMax; 'all' is stretched as a whole. */
    align: preserveAspectRatio === 'none' ? 'all' : preserveAspectRatio.slice(0, 4),
    from,
    to,
    isRoot: node.pathName?.startsWith('sqrt'),
  };
}

/** { w, items } of an outline, as readNode() gives them. */
export function readOutline(node, view) {
  const { size, hue, branch } = view;
  const svg =
    node.children.find((child) => child instanceof SvgNode) ?? node.children[0].children[0];
  const h = ems(node.style?.height ?? svg.attributes.height) * size;
  const w = widthOf(node, svg, view);
  const box = { x: 0, y: -h, w, h, size, hue, branch };
  const items = [];
  for (const piece of node.children) {
    const inner = svgIn(piece);
    for (const child of inner?.children ?? []) {
      if (child instanceof LineNode) {
        items.push({ kind: 'line', ...box, ...crossingLine(child.attributes, box) });
      } else if (child instanceof PathNode) {
        items.push({ kind: 'path', ...box, ...pathOf(child, inner, piece, size) });
      }
    }
  }
  return { w, items };
}
