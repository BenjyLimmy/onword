// How wide the letters of the maths faces are, in em.
import { layoutTree, SymbolNode } from './tree-nodes.js';

const SPACE_EM = 0.25;
const MINUS_EM = 0.778;
const GUESS_EM = 0.5;

function measured(sign, font) {
  const upright = `\\text{${sign === '%' ? '\\%' : sign}}`;
  let width = GUESS_EM;
  const look = (node) => {
    if (node instanceof SymbolNode && node.width) width = node.width;
    for (const child of node.children ?? []) look(child);
  };
  try {
    look(layoutTree(font === 'math.bold' ? `\\textbf{${sign}}` : upright));
  } catch {
    return GUESS_EM;
  }
  return width;
}

const widths = new Map();

/** Width of one sign of a text; KaTeX keeps only the first one's width when it joins a word. */
export function letterWidth(sign, font) {
  if (sign === ' ' || sign === '\u00a0') return SPACE_EM;
  const key = font + sign;
  if (!widths.has(key)) widths.set(key, measured(sign, font));
  return widths.get(key);
}

/** Width of a line in the upright maths face; a digit is as wide as every other digit. */
export const textWidth = (text, font = 'math') =>
  [...text].reduce((w, sign) => w + (sign === '−' ? MINUS_EM : letterWidth(sign, font)), 0);
