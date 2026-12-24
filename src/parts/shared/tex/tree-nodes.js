// The nodes of the layout tree that KaTeX makes, and how their styles and classes are read.
import * as katex from '../../../../assets/katex/katex.min.js';

export const { SymbolNode, SvgNode, PathNode, LineNode } = katex.__domTree;

/**
 * The tree holds the width of every glyph, so the places are
 * the same in node and in the browser, and no page is needed.
 */
export const layoutTree = (tex, options) =>
  katex.__renderToHTMLTree(tex, { displayMode: true, strict: false, ...options });

/** A length of a style, '0.5em', as a number; 0 where there is none. */
export const ems = (length) => (length ? parseFloat(length) || 0 : 0);

export const hasClass = (node, name) => node.classes?.includes(name);
export const hasAnyClass = (node, names) => names.some((name) => hasClass(node, name));
