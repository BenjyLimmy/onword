// How items come into a list from elsewhere.

import { LAST, Node, problem, rig } from '../../part/index.js';
import { nothing, quote } from '../../problems.js';
import { Track } from '../../time/index.js';
import { inOrder, liftOver } from '../shared/order.js';
import { emptyPlace, fitItem, INDENT_PX, ROW_PX, toItems } from './item.js';
import { measurePlaces } from './places.js';

export const listVerbs = {
  /** It goes to the place of its number: put(5) stands at place 5, and the places before it that nobody has are holes. */
  put(x, { at, ...options } = {}) {
    const [k] = toItems(this, x);
    if (!k) return nothing;
    const n = at ?? numberIn(k) + (this.now.index === 0 ? 1 : 0);
    const items = inOrder(this);
    const old = items[n - 1];
    if (!canPut(this, x, n, old)) return nothing;
    if (old && old !== k) return fillHole(this, old, k, x, options);
    const holes = Array.from({ length: n - 1 - items.length }, emptyPlace);
    for (const hole of holes) {
      hole.maker = this;
      fitItem(this, hole);
    }
    if (holes.length) this.setKids([...this.kids, ...holes]);
    return this.insert(n, x instanceof Node ? x : k, dressArrival(this, k, x, options));
  },
};

/** How many stand in one line, asked while the film is written. */
export function itemsPerLine() {
  return this.kids.length > 1 && rig.film ? measurePlaces(this, rig.film.pen()).per : Infinity;
}

const numberIn = (k) => Number(String(k.text ?? '').match(/\d+/)?.[0] ?? NaN);

function canPut(list, x, n, old) {
  const most = list.tracks.capacity.target();
  if (!Number.isInteger(n) || n < 1) {
    problem(
      `${list.title}.put(${quote(x)}) does not know the place`,
      "a number says it: put(5), put('packet 5'); or put('job', { at: 3 })",
    );
    return false;
  }
  if (most && n > most) {
    problem(
      `${list.title} has room for ${most}, and place ${n} is asked for`,
      'give it a larger capacity',
    );
    return false;
  }
  if (old && !old.hole) {
    problem(
      `place ${n} of ${list.title} is taken by ${quote(old.text)}`,
      `insert(${n}, x) makes room, .to([...]) writes the whole list anew`,
    );
    return false;
  }
  return true;
}

/** When a piece that is on its way as good as covers its new place. */
function arrivalOf(k, at) {
  const flight = rig.film.flights.findLast((f) => f.to === k);
  if (flight) return flight.t + flight.d * 0.8;
  const { t, d } = k.homes.at(-1);
  return d ? t + d * 0.85 : at;
}

/** Each item starts as a card with its letters exactly on the first word it copies, and goes to its place. */
export function flyIn(list, kids, t) {
  const { film } = rig;
  const d = LAST.move;
  const step = Math.min(LAST.stagger, 0.8 / kids.length);
  // not before its place is there
  const ready = kids.flatMap((k) => [k.home.t + 0.002, ...k.words.map((word) => word.readyAt)]);
  const begin = Math.max(t, ...ready);
  kids.forEach((k, i) => {
    const { home } = k;
    const start = begin + step * i;
    const [word] = k.words;
    k.homes.push(
      { t: start - 0.001, d: 0, parent: word, slot: slotOverWord(word, home, start) },
      { t: start, d, parent: list, slot: home.slot },
    );
    k.seen.keys.length = 0;
    k.seen.key(Math.min(film.t, home.t), 0, 0).key(start, 0.1, 1);
    k.ready = start + d;
    k.landed = film;
    liftOver(k, start, d);
    film.note(k, start, d, 'enter');
    film.toRead(k, start + d);
    film.sound('arrive', start + d * 0.8);
  });
  list.ready = Math.max(list.ready, begin + step * (kids.length - 1) + d);
}

function slotOverWord(word, home, t) {
  const slot = new Track(null);
  slot.at = () => {
    const { film } = rig;
    const s = word.read();
    const [, , w, h] = home.slot.at(t) ?? [0, 0, 260, ROW_PX];
    const x = word.def.left.call(word, film.pen(), s) - INDENT_PX;
    return [x, 1 + (film.place(word).h - h) / 2, w, h, 1];
  };
  return slot;
}

/** Items copied from a table come out of its words, when both are in the picture. */
export function comeOutOfTable(list, t) {
  const { film } = rig;
  const kids = list.kids.filter(
    (k) => k.words && k.landed !== film && k.words.every((word) => film.onStage(word)),
  );
  if (kids.length) flyIn(list, kids, t + 0.3);
}

/** What an author wrote and what a message has brought: the word over the link is the one that stands here now. */
function dressArrival(list, k, x, { as, ...options }) {
  const isWritten = !(x instanceof Node) && !options.from;
  const said = isWritten && rig.film?.delivered?.(list, String(x));
  if (said) {
    options.from = said;
    as ??= said.tracks.as.target() ?? undefined;
  }
  if (as !== undefined && as !== null) k.set({ as });
  return options;
}

function fillHole(list, old, k, x, options) {
  const { film } = rig;
  options = dressArrival(list, k, x, options);
  k.maker ??= list;
  const kids = list.kids.map((kid) => (kid === old ? k : kid));
  if (!film?.onStage(list) || film.still) {
    list.setKids(kids);
    return k;
  }
  const at = Math.max(film.t, list.readyAt);
  if (film.onStage(k) && k.home?.parent?.def.same) k.home.parent.unkid(k);
  Node.prototype.setKids.call(list, kids, options);
  // the hole is there until it is filled
  const last = old.seen.keys.at(-1);
  if (last?.to === 0) {
    last.t = arrivalOf(k, at);
    last.d = 0.25;
  }
  liftOver(k, at, LAST.move);
  return k;
}
