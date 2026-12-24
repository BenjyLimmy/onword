// What went wrong, where in the film file, and the repair.

import { insteadOf } from './guessed-names.js';
import { COMMAND, NAME } from './project.js';

const SOURCE = new URL('.', import.meta.url).href;
/** Whether a line of a stack is not the author's. */
const isOurs = (line) =>
  line.includes(SOURCE) || line.includes('node:') || line.includes('<anonymous>');

/** Remembers the place of the call; reading it is left for when it is needed. */
export function site() {
  const mark = {};
  Error.captureStackTrace(mark, site);
  return mark;
}

/**
 * @returns {{ file: string, line: number, column: number } | null} the first place outside this package
 */
export function place(mark) {
  if (!mark?.stack) return null;
  if (mark.found === undefined) mark.found = firstOutside(String(mark.stack));
  return mark.found;
}

function firstOutside(stack) {
  for (const line of stack.split('\n')) {
    const at = line.match(/((?:https?|file):\/\/[^\s)]+?|\/[^\s:)]+):(\d+):(\d+)\)?$/);
    if (at && !isOurs(line)) {
      return { file: at[1].replace(/[?#].*$/, ''), line: Number(at[2]), column: Number(at[3]) };
    }
  }
  return null;
}

export const lineOf = (mark) => place(mark)?.line ?? 0;

export function quote(value) {
  if (typeof value === 'string') return `'${value}'`;
  return Array.isArray(value) ? `[${value.map(quote).join(', ')}]` : String(value);
}

const isRead = (value) => typeof value === 'function' && !value.isShape;
function propOf(node, name, t) {
  const value = node.tracks[name]?.target(t);
  return isRead(value) ? value() : value;
}

/**
 * A thing as its author would name it, at t: by its
 * words, else its label, else what its colour means.
 */
export function called(node, film, t = Infinity) {
  const { def, ends } = node;
  if (def.name === 'copy' && node.src) return called(node.src, film, t);
  if (node.nodes) return piecesCalled(node, film, t);
  const title = titleOf(node, t);
  if (title) return `${def.name} "${short(title)}"`;
  if (def.name === 'link' && ends?.length > 1) {
    return `link from ${bare(ends[0], film, t)} to ${bare(ends.at(-1), film, t)}`;
  }
  const hue = propOf(node, 'as', t);
  const colours = typeof hue === 'string' ? Object.entries(film?.colours ?? {}) : [];
  const [meaning] = colours.find(([, colour]) => colour === hue) ?? [];
  return meaning ? `${def.name} (${meaning})` : def.name;
}

function piecesCalled({ nodes, owner }, film, t) {
  const words = nodes.map((n) => said(n, t));
  if (!words.length || !words.every(Boolean)) {
    return `${nodes.length} pieces of ${owner && called(owner, film, t)}`;
  }
  if (words.length > 2 && nodes[0].def.name !== 'word') {
    return `"${short(words[0])}" to "${short(words.at(-1))}"`;
  }
  return `"${short(words.join(' '))}"`;
}

function titleOf(node, t) {
  const own = said(node, t).trim();
  if (!/^[−\d.,\s]*$/.test(own)) return own;
  const name = node.def.name !== 'custom' && propOf(node, 'name', t);
  return name || propOf(node, 'label', t) || own; // a number is known by the words beside it
}

/** The same without the kind of part, where a sentence has room for the name only. */
export function bare(node, film, t) {
  const name = called(node, film, t);
  return name.match(/^\w+ (".*")$/)?.[1] ?? name;
}

/** The words a part shows by itself at t; '' for a curve or a picture. */
export function said(node, t = Infinity) {
  let words;
  try {
    words = propOf(node, node.def.main ?? 'label', t);
  } catch {
    return ''; // told where it is drawn
  }
  if (words == null || typeof words === 'object' || typeof words === 'function') return '';
  return String(typeof words === 'number' ? Math.round(words * 100) / 100 : words);
}

export function short(text, most = 24) {
  const plain = String(text)
    .replace(/\\[a-zA-Z]+\{([^{}]*)\}/g, '$1')
    .replace(/\\[,;:! ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > most ? `${plain.slice(0, most - 2).trimEnd()}...` : plain;
}

/** How many letters have to be put in, taken out or changed to make one word of the other. */
function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = i - 1;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j];
      const change = diagonal + (a[i - 1] === b[j - 1] ? 0 : 1);
      row[j] = Math.min(above + 1, row[j - 1] + 1, change);
      diagonal = above;
    }
  }
  return row[b.length];
}

/** The right words, the closest to the wrong one first. */
export function near(wrong, right, most = 12) {
  const words = [...right];
  if (typeof wrong === 'string') {
    words.sort((a, b) => distance(wrong, String(a)) - distance(wrong, String(b)));
  }
  return words.slice(0, most);
}

/**
 * Stands in for a thing the author asked for that does not exist, so that the rest still builds.
 */
export const nothing = new Proxy(function nothing() {}, {
  get(_, key) {
    if (key === Symbol.toPrimitive) return () => '';
    if (key === 'isNothing') return true;
    return key === 'then' ? undefined : nothing;
  },
  apply: () => nothing,
  set: () => true,
});

/** What does the work of a name that onword does not have, where the name is one that people guess. */
export function writeInstead(name) {
  const { write, part } = insteadOf(name) ?? {};
  return write && `write ${write}${part ? ` (${COMMAND} parts ${part})` : ''}`;
}

/**
 * What a browser says about a crash, and what an author
 * is told instead: what is wrong, and the repair.
 */
const CRASHES = [
  [
    /does not provide an export named '(\w+)'/,
    (name) => [
      `${NAME} has no "${name}"`,
      writeInstead(name) ?? `${COMMAND} parts lists what it has`,
    ],
  ],
  [
    /(\S+) is not a function/,
    (name) => [`${name}() does not exist`, `${COMMAND} parts <name> lists a part's verbs`],
  ],
  [
    /(\w+) is not defined/,
    (name) => [
      `"${name}" is not defined`,
      writeInstead(name) ??
        `if it comes from ${NAME}, put it into the line at the top: import { ..., ${name} } from '${NAME}'; if it is yours, make it before this line`,
    ],
  ],
  [
    /Cannot access '(\w+)' before initialization/,
    (name) => [`"${name}" is used before the line that makes it`, 'move its const up'],
  ],
];
export function explain(error) {
  const message = String(error?.message ?? error);
  for (const [pattern, inWords] of CRASHES) {
    const found = message.match(pattern);
    if (found) return inWords(found[1]);
  }
  if (error?.name === 'SyntaxError') return [message, 'mend the line; nothing after it was read'];
  return [message, 'the film file stopped here'];
}
