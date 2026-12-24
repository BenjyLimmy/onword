// New terms come out of the same numbers and words of other parts.
import { inspect } from '../../draw/index.js';
import { clamp, mix, rig } from '../../part/index.js';
import { setClock } from '../../time/index.js';
import { isSign } from './matching.js';

const tokenOf = (node) => node.tracks.token.target();
const middleOf = ({ x, y, w, h, k }) => [x + (w * k) / 2, y + (h * k) / 2];

const numberIn = (text) => Number(text.replace(/,/g, '').replace('−', '-'));

/** Where a number or a word stands in what a part has drawn; each place is used once. */
function findWord(texts, word, pen) {
  const isIt = (found) =>
    found === word || (word && !Number.isNaN(numberIn(word)) && numberIn(found) === numberIn(word));
  for (const item of texts) {
    for (const { 0: found, index } of item.text.matchAll(/[−-]?\d[\d,]*(?:\.\d+)?|[\p{L}]+/gu)) {
      if (item.used?.includes(index) || !isIt(found)) continue;
      item.used ??= [];
      item.used.push(index);
      const style = { size: 100, weight: 700 };
      // a sign alone may be one the text font lacks
      const share = index
        ? pen.measure(item.text.slice(0, index), style) / (pen.measure(item.text, style) || 1)
        : 0;
      const x = item.x0 + (item.x1 - item.x0) * share;
      return { x, base: item.y0 + item.size * 0.75, size: item.size };
    }
  }
  return null;
}

/**
 * What each source has written on the picture: [{ src, texts,
 * given }]; `given` counts the terms that come out of it.
 */
function writtenBy(sources, drawn) {
  const words = sources.map((src) => ({ src, texts: [], given: 0 }));
  for (const { node, op } of drawn) {
    const source = words.find(({ src }) => (src.nodes ?? [src]).some((x) => node.within(x)));
    if (!source) continue;
    const texts = inspect([op]).filter(({ kind, alpha }) => kind === 'text' && alpha > 0.3);
    source.texts.push(...texts);
  }
  return words;
}

/**
 * Map of term to where it comes from: { x, base, size }
 * of the same word, or with size 0 the middle of a part.
 */
function startsOf(kids, words, middle) {
  const starts = new Map();
  const wanted = kids.filter((kid) => tokenOf(kid).kind === 'glyph' && !isSign(tokenOf(kid)));
  for (const kid of wanted) {
    for (const source of words) {
      const found = findWord(source.texts, kid.text, rig.film.pen());
      if (!found) continue;
      starts.set(kid, found);
      source.given++;
      break;
    }
  }
  // a named place of a drawing gives the term of that name, and no other
  for (const source of words) {
    if (source.given || source.src.def?.name !== 'place') continue;
    for (const kid of wanted) {
      if (starts.has(kid) || source.src.text !== kid.text) continue;
      starts.set(kid, middle(source.src));
      source.given++;
    }
  }
  const silent = words.filter((source) => !source.given);
  if (silent.length) {
    wanted
      .filter((kid) => !starts.has(kid))
      .forEach((kid, i) => {
        starts.set(kid, middle(silent[Math.min(i, silent.length - 1)].src));
      });
  }
  return starts;
}

/**
 * Replaces the entrance of a node by these keys [t, d, to]; when it leaves later stays as it is.
 */
function replaceEntrance(node, ...entrance) {
  const { keys } = node.seen;
  const turn = keys.find((key) => key.to === 1 || key.d > 0);
  const came = turn?.to === 1 ? keys.indexOf(turn) : -1;
  const later = keys.splice(0).slice(came + 1);
  for (const key of entrance) node.seen.key(...key);
  node.seen.keys.push(...later);
}

/** The place [x, y, w, h, zoom] from which a term sets out. */
function firstSlot(token, { x, base, size }, em) {
  const w = (token.w / token.size) * em;
  const h = ((token.asc + token.desc) / token.size) * em;
  if (!size) return [x - (w * 0.4) / 2, base - (h * 0.4) / 2, w, h, 0.4];
  const zoom = (size * 1.08) / em;
  return [x, base - (token.asc / token.size) * em * zoom, w, h, zoom];
}

/** Lets a node stand at a place of the picture at `start` and go home from there in a second. */
function setOutFrom(node, slot, start) {
  const home = node.homes.at(-1);
  const track = home.slot;
  const still = Object.assign(Object.create(Object.getPrototypeOf(track)), track, {
    first: slot,
    keys: [],
  });
  node.homes = [
    { t: start, d: 0, parent: null, slot: still },
    { ...home, t: start, d: 1 },
  ];
}

/**
 * Whether one of these boxes stands on the straight way
 * of a box `to` that comes from the point [x0, y0].
 */
function isWayBlocked(boxes, [x0, y0], to) {
  const [x1, y1] = middleOf(to);
  const half = (to.h * to.k) / 2;
  return boxes.some((box) => {
    const share = clamp((middleOf(box)[0] - x0) / (x1 - x0 || 1));
    const y = mix(y0, y1, share);
    const isOver = y + half > box.y - 8 && y - half < box.y + box.h * box.k + 8;
    return share > 0 && share < 1 && isOver;
  });
}

export const flightVerbs = {};

/**
 * New terms start on the same number or word in the picture; the places are known
 * when the layout is. `all`: every kid comes in now, also one that starts nowhere.
 */
export function flyTerms(formula, kids, sources, start, all) {
  const { film } = rig;
  film.whenPlaced.push(({ place, drawn }) => {
    const middle = (src) => {
      setClock(start);
      const [x, base] = middleOf(place(src));
      return { x, base, size: 0 };
    };
    const starts = startsOf(kids, writtenBy(sources, drawn(start - 1e-3)), middle);
    const { kids: inForm } = formula.now.form;
    for (const kid of all ? kids : starts.keys()) {
      const from = starts.get(kid);
      if (!from) {
        replaceEntrance(kid, [start, 0, 0], [start + 0.5, 0.35, 1]);
        continue;
      }
      const slot = firstSlot(tokenOf(kid), from, formula.em);
      setOutFrom(kid, slot, start);
      replaceEntrance(kid, [start, 0, 0], [start, from.size ? 0.12 : 0.4, 1]);
      if (kids.length >= inForm.length) continue;
      // a word that stands on the way is passed above or below
      setClock(start + 1.5);
      const to = place(kid);
      const [x, y, w, h, zoom] = slot;
      const out = [x + (w * zoom) / 2, y + (h * zoom) / 2];
      const standing = inForm.filter((other) => !starts.has(other) && !isSign(tokenOf(other)));
      if (!isWayBlocked(standing.map(place), out, to)) continue;
      kid.hops ??= [];
      kid.hops.push({ t: start, d: 1, up: out[1] <= middleOf(to)[1] + 1 ? 1.7 : -1.7 });
    }
  });
  film.note(formula, start, 1, 'change');
}
