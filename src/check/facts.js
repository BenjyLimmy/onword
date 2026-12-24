// What a viewer can see of a thing beside its name: its state, what its colour means, its second line, and what is so with its pieces.
import { bare, short } from '../problems.js';
import { hasLetters, itemsOf } from './drawn-items.js';
import { isCarried, parentAt, partOnStage } from './where.js';

const VISIBLE = 0.3;
const LONGEST = 40; // letters of a text
const STATES = {
  ok: 'a tick',
  no: 'a cross',
  off: 'grey',
  ghost: 'an outline',
  busy: 'at work',
};
/** Parts whose own words are not their name; that of a drawing of the film's own is not seen. */
const NAMELESS = ['code', 'formula', 'custom'];

const targetOf = (node, name, t) => node.tracks[name]?.target(t);
const quoted = (text) => `"${short(text, LONGEST)}"`;
const isShown = (value) => typeof value === 'string' && hasLetters(value);

/** What the film calls this colour, or '' where it has no meaning. */
function meaningOf({ colours }, colour) {
  if (typeof colour !== 'string') return '';
  const [hue] = colour.split('.');
  return Object.keys(colours).find((name) => colours[name] === hue) ?? '';
}

/** Whether it is pale, by itself or with what it stands in. */
function isPale(node, t) {
  for (let up = node; up; up = parentAt(up, t)) if (targetOf(up, 'out', t)) return true;
  return false;
}

const looksOf = (film, node, t) =>
  [
    meaningOf(film, targetOf(node, 'as', t)),
    STATES[targetOf(node, 'state', t)],
    targetOf(node, 'broken', t) ? 'cut' : '',
    isPale(node, t) ? 'pale' : '',
  ].filter(Boolean);

/** Texts that are the same, as one with their number: 2 running, 1 empty. */
function counted(texts) {
  const counts = new Map();
  for (const text of texts) counts.set(text, (counts.get(text) ?? 0) + 1);
  return [...counts].map(([text, n]) => `${n} ${text}`);
}

/** How many of its cells look how, unless all of them are there and nothing more is to be said. */
function crowdFacts(film, crowd, t) {
  const looks = crowd.members.target(t).map((cell) => {
    if (targetOf(cell, 'on', t) === 0) return 'empty';
    const as = meaningOf(film, targetOf(cell, 'as', t) ?? targetOf(crowd, 'as', t));
    return [...new Set([as, ...looksOf(film, cell, t)])].filter(Boolean).join(' ') || 'full';
  });
  if (looks.every((look) => look === 'full')) return [];
  return [{ text: counted(looks).join(', '), isState: true }];
}

/** The pieces that look different from the whole: items, words, nodes of a graph. Those without a name are counted. */
function pieceFacts(film, whole, pieces, t) {
  const own = looksOf(film, whole, t);
  const facts = [];
  const nameless = [];
  for (const piece of pieces) {
    const looks = looksOf(film, piece, t).filter((look) => !own.includes(look));
    if (!looks.length || targetOf(piece, 'on', t) === 0) continue;
    const name = bare(piece, film, t);
    if (name.startsWith('"')) {
      facts.push({ text: `${name} ${looks.join(', ')}`, piece: name, isState: true });
    } else nameless.push(`${piece.def.name} ${looks.join(', ')}`);
  }
  return [...facts, ...counted(nameless).map((text) => ({ text, isState: true }))];
}

/** What can be read in a drawing of the film's own, in a colour with a meaning: the rest is mostly labels. */
const drawnFacts = (film, drawing, drawn) =>
  drawn
    .filter(({ node, alpha }) => node === drawing && alpha > VISIBLE)
    .flatMap(itemsOf)
    .filter(({ kind, alpha, text }) => kind === 'text' && alpha > VISIBLE && hasLetters(text))
    .map(({ text, fill }) => ({ text, meaning: meaningOf(film, fill) }))
    .filter(({ meaning }) => meaning)
    .map(({ text, meaning }) => ({
      text: `${quoted(text)} ${meaning}`,
      piece: text,
      isState: false,
    }));

/** The words of its own that a sentence may call it by, or ''. */
function wordsOn(film, node, t) {
  const label = targetOf(node, 'label', t);
  if (isShown(label)) return label;
  if (node.def.layout || NAMELESS.includes(node.def.name)) return '';
  const own = bare(node, film, t);
  return own.startsWith('"') ? own : '';
}

/** Where a line ends, by the words of the thing, else by those of what it stands in. */
function endWords(film, end, t) {
  for (let up = end.nodes?.[0] ?? end; up; up = parentAt(up, t)) {
    const words = wordsOn(film, up, t);
    if (words) return words;
  }
  return '';
}

function nameOf(film, node, t) {
  const label = targetOf(node, 'label', t);
  return isShown(label) ? quoted(label) : bare(node, film, t);
}

function thingOf(film, node, pieces, drawn, t) {
  const isCrowd = node.def.name === 'cells';
  const sub = targetOf(node, 'sub', t);
  const drawings = [node, ...pieces].filter(({ def }) => def.name === 'custom');
  const own = isCrowd ? [] : looksOf(film, node, t); // the cells of a crowd say it
  const facts = [
    ...own.map((text) => ({ text, isState: true })),
    ...(isShown(sub) ? [{ text: quoted(sub), isState: false }] : []),
    ...(isCrowd ? crowdFacts(film, node, t) : pieceFacts(film, node, pieces, t)),
    ...drawings.flatMap((drawing) => drawnFacts(film, drawing, drawn)),
  ];
  return {
    node,
    name: nameOf(film, node, t),
    words: wordsOn(film, node, t),
    ends: (node.def.overlay ? node.ends : []).map((end) => endWords(film, end, t)),
    facts: [...new Map(facts.map((fact) => [fact.text, fact])).values()],
  };
}

/**
 * The things on the stage at t: parts and titled frames.
 * @returns {{ node, name: string, words: string, ends: string[], facts: { text: string, piece?: string, isState: boolean }[] }[]}
 * words: what a sentence may call it; ends: the same of the two ends of a line; piece: of which piece a fact is; isState: whether it is more than words
 */
export function thingsAt(film, t) {
  const isThere = (node) =>
    !node.nodes && node.homes.length && !isCarried(node) && film.presence(node) > VISIBLE;
  const pieces = new Map();
  for (const node of film.at(t, () => film.nodes.filter(isThere))) {
    if (node.def.layout && !node.framedAt(t)) continue;
    const whole = node.def.overlay || node.def.layout ? node : partOnStage(node, t);
    if (!pieces.has(whole)) pieces.set(whole, []);
    if (node !== whole) pieces.get(whole).push(node);
  }
  const drawn = film.drawn(t);
  return [...pieces].map(([node, own]) => thingOf(film, node, own, drawn, t));
}
