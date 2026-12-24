// From the source of a formula to its terms and their places.
import { markStacks, readNode, shifted } from './layout-tree.js';
import { isTex, plainToTex } from './plain-to-tex.js';
import { bottomOf, joinTerms, topOf } from './terms.js';
import { hasClass, layoutTree } from './tree-nodes.js';

const LINE_EM = 0.045;
/** A formula is at least as high and as deep as its letters may be. */
const LEAST_ASC_EM = 0.7;
const LEAST_DESC_EM = 0.2;

/**
 * '\frac' in a plain string is a form feed and 'rac'. No
 * formula holds such a sign, so the backslash is put back.
 */
const LOST_COMMANDS = { '\f': '\\f', '\t': '\\t', '\b': '\\b', '\v': '\\v', '\r': '\\r' };
const mendBackslashes = (source) => source.replace(/[\f\t\b\v\r]/g, (sign) => LOST_COMMANDS[sign]);

// KaTeX takes the name of any colour: two letters say which of the film's it is.
const A = 97;
const colourTag = (i) => `q${String.fromCharCode(A + Math.floor(i / 26), A + (i % 26))}`;
const colourIndex = (tag) => (tag.charCodeAt(1) - A) * 26 + tag.charCodeAt(2) - A;

/** The names of values, written \k or k, stand aside while the rest is read. */
const hideValues = (source, slots) =>
  Object.keys(slots).reduce(
    (text, name, i) =>
      text.replace(
        new RegExp(`\\\\${name}(?![A-Za-z{])|(?<![\\\\A-Za-z])${name}(?![A-Za-z{])`, 'g'),
        `§${i}§`,
      ),
    source,
  );

function valueTex([name, text]) {
  const inner = /^[\d.,−-]*$/.test(text)
    ? text.replace(/[−-]/g, '{-}').replace(/,/g, '{,}')
    : `\\text{${text.replace(/[%#&$_{}]/g, '\\$&')}}`;
  return `{\\htmlClass{slot-${name}}{${inner || '0'}}}`;
}

function texOf(source, colours, slots) {
  let tex = mendBackslashes(source);
  // '\gap{h}' in a plain string is 'gap{h}'
  for (const name of colours) {
    tex = tex.replace(new RegExp(`(?<![\\\\A-Za-z])${name}(?=\\{)`, 'g'), `\\${name}`);
  }
  const own = new Set([...colours, ...Object.keys(slots)]);
  const hidden = hideValues(tex, slots);
  tex = isTex(tex, own) ? hidden : plainToTex(hidden);
  tex = tex.replace(/§(\d+)§/g, (_, i) => valueTex(Object.entries(slots)[i]));
  colours.forEach((name, i) => {
    tex = tex.replace(new RegExp(`\\\\${name}\\s*(?=\\{)`, 'g'), `\\textcolor{${colourTag(i)}}`);
  });
  return tex;
}

function treeOf(tex) {
  try {
    return layoutTree(tex, { trust: true, throwOnError: true, minRuleThickness: LINE_EM });
  } catch (error) {
    throw new Error(
      String(error.message)
        .replace(/^KaTeX parse error: /, '')
        .replace(/ at position \d+: .*$/s, '')
        .replace(/ at end of input: .*$/s, ' at its end'),
    );
  }
}

/** The parts of a line between which KaTeX lets it break. */
function basesOf(node) {
  if (hasClass(node, 'base')) return [node];
  if (hasClass(node, 'tag')) return [];
  return (node.children ?? []).flatMap(basesOf);
}

function typesetNow(source, colours, slots) {
  const items = [];
  let w = 0;
  for (const base of basesOf(treeOf(texOf(source, colours, slots)))) {
    const box = readNode(markStacks(base), { size: 1, branch: '' });
    items.push(...shifted(box.items, w, 0));
    w += box.w;
  }
  const terms = joinTerms(items);
  for (const term of terms) {
    term.hue = term.hue === undefined ? null : (colours[colourIndex(term.hue)] ?? null);
  }
  return {
    terms,
    w,
    asc: Math.max(LEAST_ASC_EM, ...terms.map(topOf)),
    desc: Math.max(LEAST_DESC_EM, ...terms.map(bottomOf)),
  };
}

const typesetBefore = new Map();
/**
 * The terms of a formula in the order they are read, places in em from its left end and its baseline.
 * @param {string} source
 * @param {{ colours: string[], slots: Record<string, string> }} names  slots: the widest text of every value
 * @returns {{ terms, w, asc, desc }} or throws an Error with a message for the author
 */
export function typeset(source, { colours = [], slots = {} } = {}) {
  const key = JSON.stringify([source, slots, colours]);
  if (!typesetBefore.has(key)) typesetBefore.set(key, typesetNow(String(source), colours, slots));
  return structuredClone(typesetBefore.get(key));
}
