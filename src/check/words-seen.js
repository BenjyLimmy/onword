// Every look at the words of a film, 20 in a second: when each text is on the screen, and which two lie on each other. What is so only for a moment is not in the frames of the storyboard.
import { commonOf, hasLetters, isSolid, itemsOf, shareIn } from './drawn-items.js';
import { LOOK_S, looksInChange } from './looks.js';
import { oncePerFilm } from './once.js';
import { isInMessage } from './where.js';

/** Of its strength: what is seen at all, and what can be read. */
const SEEN = 0.3;
const READABLE = 0.6;
const GAP_S = 0.5; // what is away no longer than that has not gone: something passed over it, or it stands in the next picture
const LIES = 0.25; // of the strength of both, from which on one makes the other hard to read
const SHARE = 0.3; // of the smaller one that lies on the other
const OPAQUE = 0.9; // of its strength: what is paler lets the words below it be read
const CUT = 0.8; // of its width: with less of it nobody reads it
const STILL_PX = 2; // what goes further than that from one look to the next is on its way

const isPartCard = ({ def }) => def.name === 'card' && !!def.scene;

/** A text keeps its name while a number in it runs. */
const nameOf = (text) => text.replace(/\d+(?:[.,:]\d+)*/g, '#').trim();

const areaOf = ({ x0, y0, x1, y1 }) => (x1 - x0) * (y1 - y0);

/** What two boxes have in common, as a box. */
const sharedBy = (a, b) => ({
  x0: Math.max(a.x0, b.x0),
  y0: Math.max(a.y0, b.y0),
  x1: Math.min(a.x1, b.x1),
  y1: Math.min(a.y1, b.y1),
});

/** Whether b goes on where a ends: a line of words in several colours is drawn in pieces. */
const goesOn = (a, b) =>
  a.size === b.size && a.y1 === b.y1 && a.alpha === b.alpha && Math.abs(b.x0 - a.x1) < 1;

/** Whether the edge or a window cuts a good part of it off: nobody can read the rest. */
const isCut = ({ x0, x1, whole }) => x1 - x0 < CUT * (whole[2] - whole[0]);

/** The lines of words that one node draws, each with its place in the order of drawing. */
function linesOf(items, first) {
  const lines = [];
  for (const [i, item] of items.entries()) {
    if (item.kind !== 'text' || isCut(item)) continue;
    const last = lines.at(-1);
    if (last && goesOn(last, item)) {
      last.text += item.text;
      // it lies as high as its last piece, for the ground of that one is drawn after the first
      Object.assign(last, { x1: item.x1, upTo: item.upTo, at: first + i });
    } else lines.push({ ...item, at: first + i });
  }
  return lines;
}

/** Whether nothing shines through the shape: it is all there, or fades in one group with what lies below it. */
const hides = (solid, { by }) => solid.alpha > OPAQUE || (!!by && solid.by === by);

/** The words that are seen at t and lie bare, and the shapes that hide what is drawn before them. */
export function lookAt(film, t) {
  const [words, solids] = [[], []];
  let first = 0;
  for (const entry of film.seen(t)) {
    const items = itemsOf(entry);
    for (const [i, item] of items.entries()) {
      if (isSolid({ ...item, alpha: 1 })) solids.push({ ...item, at: first + i });
    }
    // passing.js looks at what is sent, and the card of a part stands as long as it is read
    if (!entry.node.def.carrier && !isInMessage(entry.node, t) && !isPartCard(entry.node)) {
      for (const line of linesOf(items, first)) {
        if (line.alpha < LIES || !hasLetters(line.text)) continue;
        words.push({ ...line, node: entry.node, name: nameOf(line.text) });
      }
    }
    first += items.length;
  }
  const isBare = (word) =>
    !solids.some((one) => one.at > word.at && hides(one, word) && shareIn(one, word) > 0.5);
  return { words: words.filter(isBare), solids };
}

/** Whether the word stood in the same place at the look before. */
const isStill = (word, before) =>
  before.some(
    (was) =>
      was.name === word.name &&
      Math.abs(was.x0 - word.x0) < STILL_PX &&
      Math.abs(was.y0 - word.y0) < STILL_PX,
  );

function lieOnEachOther(a, b, solids) {
  const [w, h] = commonOf(a, b);
  if (w <= 0 || h <= 0 || w * h <= SHARE * Math.min(areaOf(a), areaOf(b))) return false;
  const [lower, upper] = a.at < b.at ? [a, b] : [b, a];
  const shared = sharedBy(a, b);
  return !solids.some(
    (one) =>
      one.at > lower.at && one.at < upper.at && hides(one, lower) && shareIn(one, shared) > 0.6,
  );
}

/** Notes that something is so at this look: in the stretch that goes on, or in a new one. */
function goOn(stretches, t, gap, fresh) {
  const last = stretches.at(-1);
  if (last && t - last.to <= gap + LOOK_S / 2) return Object.assign(last, { to: t });
  const one = { from: t, to: t, looks: 0, ...fresh };
  stretches.push(one);
  return one;
}

function noteTimes(times, word, t) {
  if (word.alpha < SEEN) return;
  const { name, text, node, x0, y0 } = word;
  if (!times.has(name)) times.set(name, []);
  const one = goOn(times.get(name), t, GAP_S, { name, text, node, at: [x0, y0], read: 0 });
  if (one.lookedAt === t) return; // the same words in another place
  one.lookedAt = t;
  one.looks += 1;
  one.way = Math.max(one.way ?? 0, Math.hypot(x0 - one.at[0], y0 - one.at[1]));
  one.peak = Math.max(one.peak ?? 0, word.alpha);
  if (word.alpha >= READABLE && !(word.upTo < 1)) one.read += LOOK_S;
}

/** Every two texts of a look that lie on each other, and stood in their places at the look before. */
const pairsOf = ({ words, solids }, before) =>
  words.flatMap((a, i) =>
    words
      .slice(i + 1)
      .filter((b) => a.name !== b.name && lieOnEachOther(a, b, solids))
      .filter((b) => isStill(a, before) && isStill(b, before))
      .map((b) => ({ key: `${a.name}|${b.name}`, a, b })),
  );

function notePairs(pairs, found, t) {
  for (const { key, a, b } of found) {
    if (!pairs.has(key)) pairs.set(key, []);
    const pair = goOn(pairs.get(key), t, LOOK_S, { a, b });
    if (pair.lookedAt !== t) pair.looks += 1;
    pair.lookedAt = t;
  }
}

/** The looks of a film: [first, last][], of which each but the first is as the one before it where nothing changes. */
function stretchesOf(film) {
  const inChange = new Set(looksInChange(film));
  const list = [];
  for (let n = 0; n * LOOK_S < film.duration; n++) {
    const isQuiet = !inChange.has(n) && !inChange.has(n - 1);
    if (isQuiet && list.length && list.at(-1).isQuiet) list.at(-1).last = n;
    else list.push({ first: n, last: n, isQuiet });
  }
  return list;
}

const areSame = (one, other) =>
  one.words.length === other.words.length &&
  one.words.every(({ text, alpha, x0, y0 }, i) => {
    const word = other.words[i];
    return word.text === text && word.alpha === alpha && word.x0 === x0 && word.y0 === y0;
  });

/** Every look, in its order: visit(look, t). Where nothing changes, and the end is as the beginning, one is enough. */
function lookThrough(film, visit) {
  for (const { first, last } of stretchesOf(film)) {
    const look = lookAt(film, first * LOOK_S);
    const isOne = last > first && areSame(look, lookAt(film, last * LOOK_S));
    visit(look, first * LOOK_S);
    for (let n = first + 1; n <= last; n++) {
      visit(isOne ? look : lookAt(film, n * LOOK_S), n * LOOK_S);
    }
  }
}

/**
 * @returns {{ times: object[][], pairs: object[] }} times: of each text the stretches in which it is
 * on the screen, wherever: { name, text, node, from, to, looks, read, way, peak }, `read`: seconds in
 * which it is complete and strong enough, `way`: px from where it was first; pairs: each stretch in
 * which two texts that stand still lie on each other: { a, b, from, to, looks }
 */
export const wordsSeen = oncePerFilm((film) => {
  const [times, pairs] = [new Map(), new Map()];
  let before = { words: [] };
  let found = [];
  lookThrough(film, (look, t) => {
    for (const word of look.words) noteTimes(times, word, t);
    // a look that is as the one before has the same pairs, once these have been seen to stand still
    if (look !== before || !before.isSettled) found = pairsOf(look, before.words);
    look.isSettled = look === before;
    notePairs(pairs, found, t);
    before = look;
  });
  return { times: [...times.values()], pairs: [...pairs.values()].flat() };
});
