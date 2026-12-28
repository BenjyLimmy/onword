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

/** The places outside this package in a stack, the innermost first: [{ file, line }]. */
function placesOf(mark) {
  if (!mark?.stack) return [];
  mark.places ??= String(mark.stack)
    .split('\n')
    .flatMap((line) => {
      const at = line.match(/((?:https?|file):\/\/[^\s)]+?|\/[^\s:)]+):(\d+):(\d+)\)?$/);
      return at && !isOurs(line)
        ? [{ file: at[1].replace(/[?#].*$/, ''), line: Number(at[2]) }]
        : [];
    });
  return mark.places;
}

/** The files in which a sentence of the film is said. What another file does was called from one of them. */
const speaking = new Set();
/** A film is built. Its first run tells where it speaks, and the later ones know it. */
export const forgetSentences = () => speaking.clear();
/** The line of a sentence. */
export function lineOfSentence(mark) {
  const [at] = placesOf(mark);
  if (at) speaking.add(at.file);
  return lineOf(mark);
}

/**
 * The place that an author looks for, and by which ways it came to the place that is meant. A function
 * that many call is not that place: neither one in a file that says nothing, nor one that stands
 * above the sentence, or above the statement, that calls it.
 */
function placeOf(mark, maker) {
  const own = placesOf(mark);
  const isInFilm = (at) => speaking.has(at.file);
  const all = own.length && !own.some(isInFilm) ? [...own, ...placesOf(maker)] : own;
  const { file } = all.find(isInFilm) ?? {};
  if (!file) return { at: all[0], ways: [] };
  const call = all.findLast((at) => at.file === file);
  const i = all.findIndex((at) => at.file === file && at.line >= call.line);
  return { at: all[i], ways: all.slice(0, i).reverse() };
}

/**
 * A film may take its drawings from files beside it. A line in the first of these is its number and
 * so many more, in the second one twice as many more: one number tells the line and the file.
 */
const LINES_OF_A_FILE = 100_000;
let filmFile = '';
let beside = [];
/** A line that was reached through a function that others call too is a little more than its number: so many millionths tell which of these ways it was. */
const WAYS_OF_A_LINE = 1_000_000;
let ways = [];

/** A film file is opened: every other file is one beside it. */
export function beginFile(url) {
  filmFile = url;
  beside = [];
  ways = [];
}

/** What the numbers of lines stand for: the files beside the film from which a line was told of, by their paths from the film, and the ways to a line. */
export const placesTold = () => ({ beside, ways });
/** For the program outside the page, which has the numbers from there. */
export function knowPlaces(known) {
  ({ beside, ways } = known);
}

function pathFrom(from, to) {
  const [a, b] = [from.split('/').slice(0, -1), to.split('/')];
  const same = a.findIndex((folder, i) => folder !== b[i]);
  const up = same < 0 ? 0 : a.length - same;
  return [...Array(up).fill('..'), ...b.slice(a.length - up)].join('/');
}

export function lineIn(file, line) {
  if (!filmFile || !line || file === filmFile) return line;
  const name = pathFrom(filmFile, file);
  if (!beside.includes(name)) beside.push(name);
  return line + LINES_OF_A_FILE * (beside.indexOf(name) + 1);
}

/** The line of the film from which a thing was made or done, 0 where none is known. `maker`: the site of the part that does it, for what nobody calls: a function that draws. */
export function lineOf(mark, maker = null) {
  const { at, ways: through } = placeOf(mark, maker);
  if (!at) return 0;
  const line = lineIn(at.file, at.line);
  if (!through.length) return line;
  const way = [...new Set(through.map((one) => lineIn(one.file, one.line)))].join(' ');
  if (!ways.includes(way)) ways.push(way);
  return line + (ways.indexOf(way) + 1) / WAYS_OF_A_LINE;
}

export const isInFilmFile = (line) => line < LINES_OF_A_FILE;
/** The number of the line in its file. */
export const rowOf = (line) => Math.floor(line % LINES_OF_A_FILE);

/** 'road.js:6', and 'line 6' of the film file. */
function shortText(line) {
  if (isInFilmFile(line)) return `line ${rowOf(line)}`;
  return `${beside[Math.floor(line / LINES_OF_A_FILE) - 1].split('/').at(-1)}:${rowOf(line)}`;
}

/** By which functions that others call too it came to the line: 'road.js:6', or ''. */
function wayTo(line) {
  const way = ways[Math.round((line % 1) * WAYS_OF_A_LINE) - 1];
  return way ? way.split(' ').map(Number).map(shortText).join(', ') : '';
}

/** A line as it is told: '6', or '6 of shapes/road.js'; with `way`, behind it the function that was called there: '6 (through road.js:2)'; `short` for a table: 'road.js:6'. */
export function lineText(line, { short = false, way = false } = {}) {
  if (!line) return '?';
  if (short) return isInFilmFile(line) ? String(rowOf(line)) : shortText(line);
  const file = isInFilmFile(line) ? '' : ` of ${beside[Math.floor(line / LINES_OF_A_FILE) - 1]}`;
  const through = way ? wayTo(line) : '';
  return `${rowOf(line)}${file}${through && ` (through ${through})`}`;
}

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
    /module '(\.{1,2}\/[^']+)' does not provide an export named '(\w+)'/,
    (file, name) => [`${file} has no "${name}"`, `write export before it in ${file}`],
  ],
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
    /^pen: unknown (.+?) '(.*)'; there is: (.*)$/,
    (what, name, names) => [`pen: unknown ${what} '${name}'`, `write one of: ${names}`],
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
    if (found) return inWords(...found.slice(1));
  }
  if (error?.name === 'SyntaxError') return [message, 'mend the line; nothing after it was read'];
  return [message, 'the film file stopped here'];
}
