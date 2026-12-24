// Names that are spoken and cannot be read anywhere in the picture, or only later.
import { bare, lineOf, said } from '../problems.js';
import { itemsOf } from './drawn-items.js';
import { story } from './story.js';

const VISIBLE = 0.35;

/** A spoken word without its signs. */
const clean = (word) =>
  word
    .replace(/’/g, "'")
    .replace(/^[^\p{L}\p{N}/$]+|[^\p{L}\p{N}]+$/gu, '')
    .replace(/'s$/, '');

/** Without the s of the plural, in small letters. */
const singular = (word) => word.toLowerCase().replace(/(?<=\w{2})s$/, '');

/** CoreDNS -> core, dns; web-1 -> web, 1. */
const bitsOf = (text) =>
  text
    .split(/[^\p{L}\p{N}]+|(?<=\p{Ll})(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})/u)
    .filter(Boolean)
    .map(singular);

/** web.shop and web-1 stay one word. */
const wordsOf = (text) =>
  text.split(/[^\p{L}\p{N}._-]+/u).map((word) => singular(word.replace(/^[._-]+|[._-]+$/g, '')));

/** Where the words of a name stand one after the other in a list, or -1. */
const placeIn = (list, name) =>
  list.findIndex((_, i) => name.every((word, k) => list[i + k] === word));

/** "the first", "the last two": such words count or point; what they name comes after them. */
const COUNTS = new Set(
  'the a an this that these those its other next first second third fourth fifth last one two three four five six seven eight nine ten old new same'
    .split(' ')
    .map(singular),
);
const CALENDAR =
  /^(mon|tues|wednes|thurs|fri|satur|sun)days?$|^(january|february|march|april|may|june|july|august|september|october|november|december|christmas|easter|english|earth)$/i;

/** The texts that a node has at t, also those that are not drawn whole. */
const textsOf = (node, t) =>
  [said(node, t), node.tracks.label?.target(t), node.tracks.sub?.target(t)].filter(
    (text) => typeof text === 'string' && text,
  );

/** Everything that can be read on the stage between two times. */
function readable(film, from, to) {
  const changes = [
    ...film.cues.map((cue) => cue.settled + 0.05),
    ...film.events.filter((e) => e.kind === 'journey').map((e) => e.t + e.d * 0.6),
  ];
  const texts = new Set();
  for (const t of [from, ...changes.filter((t) => t > from && t < to), to]) {
    for (const entry of film.drawn(t)) {
      if (entry.alpha <= VISIBLE) continue;
      for (const { kind, alpha, text } of itemsOf(entry)) {
        if (kind === 'text' && alpha > VISIBLE) texts.add(text);
      }
    }
    film.at(t, () => {
      for (const node of film.nodes) {
        if (node.nodes || !node.homes.length || film.presence(node) <= VISIBLE) continue;
        for (const text of textsOf(node, t)) texts.add(text);
      }
    });
  }
  return [...texts];
}

/** Whether a written word looks like the name of a thing: 4e2, web.shop, CoreDNS, TCP, and Service in `a Service`. */
function isName(word, before = '') {
  if (!/\p{L}/u.test(word) || word.length < 2) return false;
  if (/^(e\.g|i\.e|a\.m|p\.m|ok|vs)$/i.test(word)) return false;
  if (/^\d[\d.,]*\p{Ll}{1,3}$/u.test(word)) return false; // 1st, 200ms
  if (/\d|\p{L}[._/]\p{L}|\p{Lu}{2}|\p{Ll}\p{Lu}/u.test(word)) return true;
  // a Service is a kind of thing; Kubernetes, Saturday and Ann need no picture
  const isKind = /^(an?|another|each|every|one|this|that|your|my|two|three)$/i.test(before);
  return isKind && /^\p{Lu}\p{Ll}/u.test(word) && !CALENDAR.test(word);
}

/** The parts of the film that are known by a name of one to three words. */
function namedParts(film) {
  return film.nodes
    .filter(
      ({ nodes, def, homes, site }) =>
        !nodes &&
        !def.carrier &&
        !def.overlay &&
        !['text', 'number', 'formula'].includes(def.name) &&
        homes.length &&
        lineOf(site),
    )
    .map((node) => {
      const label = node.tracks.label?.target(0) || said(node, 0) || '';
      return { node, name: bitsOf(String(label)) };
    })
    .filter(
      ({ name }) =>
        name.length > 0 &&
        name.length < 4 &&
        name.join('').length > 3 &&
        !name.every((word) => COUNTS.has(word)),
    );
}

/** When a part comes within the next words after a sentence, or undefined. */
function comesSoonAfter(film, node, row) {
  const entrance = film.events.find(
    (e) => e.kind === 'enter' && (e.node === node || node.within?.(e.node)),
  );
  if (!entrance || entrance.t < row.end + 0.8 || entrance.t > row.end + 6) return undefined;
  return film.at(entrance.t + 0.6, () => node.def.empty?.call(node)) ? undefined : entrance.t;
}

/** The parts whose name this sentence says and that only come after it. */
function reportEarlyNames(film, row, parts, read, told) {
  const spoken = row.words.map((w) => singular(clean(w.text)));
  for (const { node, name } of parts) {
    const at = placeIn(spoken, name);
    if (at < 0 || told.has(node)) continue;
    const comes = comesSoonAfter(film, node, row);
    if (comes === undefined || read.some((bits) => placeIn(bits, name) >= 0)) continue;
    told.add(node);
    film.problem(
      `${bare(node, film, comes)} is spoken of at ${row.words[at].start.toFixed(1)} s and comes at ${comes.toFixed(1)} s`,
      'let it come at the word that names it',
      row.line.line,
      `late ${node.id}`,
    );
  }
}

/** Notes the names in a sentence that could not be read so far. @param read { words, bits } @param unseen name -> { word, row, times } */
function noteUnseen(row, read, unseen) {
  for (const [i, { text, start }] of row.words.entries()) {
    const word = clean(text);
    const name = singular(word);
    if (!isName(word, row.words[i - 1]?.text) || read.words.has(name)) continue;
    if (!/[._/]/.test(word) && placeIn(read.bits.flat(), bitsOf(word)) >= 0) continue;
    if (unseen.has(name)) unseen.get(name).times.push(start);
    else unseen.set(name, { word, row, times: [start] });
  }
}

/** A name that the narrator says and that could not be read anywhere until then; and a thing of the film that is spoken of just before it comes. */
export function namesNotSeen(film) {
  const words = new Set(); // that could be read so far
  const bits = []; // the same texts, each cut into its bits
  const unseen = new Map();
  const told = new Set();
  const parts = namedParts(film);
  for (const row of story(film)) {
    for (const text of readable(film, row.start - 0.3, row.end + 0.8)) {
      for (const word of wordsOf(text)) words.add(word);
      bits.push(bitsOf(text));
    }
    if (row.who !== 'narrator') continue;
    noteUnseen(row, { words, bits }, unseen);
    reportEarlyNames(film, row, parts, bits, told);
  }
  for (const { word, row, times } of unseen.values()) {
    film.problem(
      `"${word}" is spoken at ${times.map((t) => t.toFixed(0)).join(', ')} s and is nowhere in the picture`,
      'show the thing itself at that word, or its name on what it belongs to: a box, .set({ sub }), add(text(...)), brace(x, ...); or say what the viewer does see',
      row.line.line,
      `unseen ${word}`,
    );
  }
}
