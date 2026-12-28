// What a viewer counts as one thing: a frame with one program in it, a list with its items, three equal pods.
import { itemsOf } from './drawn-items.js';
import { isDrawn } from './new-names.js';
import { hadPlaceIn } from './where.js';

const VISIBLE = 0.3;
const LONGEST_NAME = 40; // letters: more is a text to read
/** Parts whose own words are not their name. */
const WRITTEN = ['code', 'formula'];
/** What says something about a thing, or belongs to its frame. */
const BESIDE = ['text', 'icon'];

const textOf = (node, name, t) => {
  const value = node.tracks[name]?.target(t);
  return typeof value === 'string' ? value : '';
};

/** Everything that can be read on a node at t. */
const textsOn = (film, node, t) =>
  film
    .drawn(t)
    .filter((entry) => entry.alpha > VISIBLE && hadPlaceIn(entry.node, node, t))
    .flatMap(itemsOf)
    .filter((item) => item.kind === 'text')
    .map((item) => item.text);

/** What the author calls it. */
function nameOf(node, t) {
  const { def } = node;
  const label = textOf(node, 'label', t);
  if (label || WRITTEN.includes(def.name)) return label;
  const own = textOf(node, def.main ?? 'label', t);
  return def.nameless || own.length > LONGEST_NAME ? '' : own;
}

/** Whether it only keeps a place for what comes into it later. */
function isWaiting(node, name, texts, t) {
  if (node.def.name === 'cells') return node.kids.every((cell) => cell.tracks.on?.target(t) === 0);
  return ['terminal', 'list'].includes(node.def.name) && texts.every((text) => text === name);
}

function thingOf(film, node, t) {
  const name = nameOf(node, t);
  const texts = textsOn(film, node, t);
  const kind = node.def.name;
  const { w, h } = film.extent(node);
  return {
    kind,
    count: kind === 'cells' ? node.kids.length : 1,
    nodes: [node],
    names: name ? [name] : [],
    titles: name ? [name] : [],
    texts,
    icon: kind === 'icon' ? textOf(node, 'name', t) : textOf(node, 'icon', t),
    drawing: kind === 'custom' ? `${Math.round(w)} x ${Math.round(h)}` : '',
    isEmpty: isWaiting(node, name, texts, t),
  };
}

/** web-1 and web-2, 10.0.0.4 and 10.0.0.7: a name without what tells equal things apart. */
const withoutNumber = (name = '') =>
  name
    .toLowerCase()
    .replace(/[^\s-]*\d[^\s-]*/g, '')
    .replace(/[^\p{L}]+/gu, ' ')
    .trim();

/** The first and the last word: "test cluster" and "large cluster", "pod cart" and "pod web". */
const outerWords = (name) =>
  [name.split(' ')[0], name.split(' ').at(-1)].filter((word) => word.length > 2);

/** Whether two things are of one sort to a viewer. */
function isEqual(a, b) {
  if (a.kind !== b.kind) return false;
  if (a.icon && a.icon === b.icon && a.kind !== 'frame') return true;
  if (a.drawing && a.drawing === b.drawing) return true;
  const [one, other] = [withoutNumber(a.names[0]), withoutNumber(b.names[0])];
  return one === other || outerWords(one).some((word) => outerWords(other).includes(word));
}

const together = (things) => ({
  ...things[0],
  count: things.reduce((sum, { count }) => sum + count, 0),
  inside: things.reduce((sum, { inside = 0 }) => sum + inside, 0),
  nodes: things.flatMap(({ nodes }) => nodes),
  names: [...new Set(things.flatMap(({ names }) => names))],
  titles: [...new Set(things.flatMap(({ titles }) => titles))],
  texts: things.flatMap(({ texts }) => texts),
  isEmpty: things.every(({ isEmpty }) => isEmpty),
});

/** Things of one sort as one. */
export function inSorts(things, isSame = isEqual) {
  const sorts = [];
  for (const thing of things) {
    const sort = sorts.find(([first]) => isSame(first, thing));
    if (sort) sort.push(thing);
    else sorts.push([thing]);
  }
  return sorts.map(together);
}

/** A frame is one thing with what is in it. Where several things in it have names, each of them counts, and not the frame. */
function inFrame(node, kids, t) {
  const label = textOf(node, 'label', t);
  const inner = inSorts(kids.filter(({ kind }) => !BESIDE.includes(kind)));
  const named = inner.filter(({ names }) => names.length);
  if (named.length > 1) return named;
  const one = named[0] ?? inner[0];
  const icon = one?.icon || kids.find((kid) => kid.icon)?.icon || '';
  const names = [label, ...(one?.names ?? [])];
  const inside = one?.names.length ? one.count : 0; // three pods in the frame "pods"
  const titles = [label];
  const frame = { nodes: [node], names, titles, texts: titles, isEmpty: true, count: 0 };
  const all = together([frame, ...kids]);
  return [{ ...all, kind: 'frame', names, titles, icon, count: 1, inside }];
}

/** Whether words and icons lie on a part, and not one arrangement on another. */
const isStack = (film, node, t, isNew) =>
  node.def.name === 'over' &&
  node.members
    .target(t)
    .filter((kid) => kid.def.layout)
    .flatMap((kid) => thingsIn(film, kid, t, isNew))
    .every(({ kind }) => BESIDE.includes(kind));

/** What lies on each other is one thing, called by what has a name. */
function onEachOther(kids) {
  const { nodes } = together(kids);
  return [{ ...together(kids), ...kids.find(({ names }) => names.length), nodes, count: 1 }];
}

/** The things in a node of which `isNew` says that they were not there before. */
export function thingsIn(film, node, t, isNew) {
  if (node.def.name === 'lifeline') return [];
  if (!node.def.layout)
    return isNew(node) && isDrawn(film, node, t) ? [thingOf(film, node, t)] : [];
  const kids = node.members.target(t).flatMap((kid) => thingsIn(film, kid, t, isNew));
  if (isNew(node) && node.framedAt(t)) return inFrame(node, kids, t);
  return kids.length > 1 && isStack(film, node, t, isNew) ? onEachOther(kids) : kids;
}
