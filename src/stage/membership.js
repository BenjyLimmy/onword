// A container gets other kids: who left, who came, who moved here from elsewhere.

import { known } from '../part/index.js';
import { LAST } from '../time/index.js';
import { secondsBetween } from './coming.js';
import { fastest } from './travel-time.js';
import { giveHome, tree, within } from './tree.js';

const AFTER_ROOM_S = 0.35;

export const membership = {
  /** From now on these are the kids of the box, in this order. */
  membership(box, list, given = {}) {
    const old = box.members.target();
    const added = list.filter((x) => !old.includes(x));
    const gone = old.filter((x) => !list.includes(x));
    const isOn = this.onStage(box);
    const { layout } = box.def;
    // what this very function has ended is seen to be over before something else is in its place
    const over = isOn ? gone.filter((x) => this.cue && x.ended?.cue === this.cue) : [];
    for (const { ended } of over) box.ready = Math.max(box.ready, ended.t + LAST.over);
    // parts that go somewhere wait until what has just arrived was seen, unless it is what makes them go
    const goes = added.filter((x) => this.onStage(x) && !x.def.overlay);
    if (isOn && layout && goes.length && !this.isAnswering([box, ...goes])) this.beat();
    const t = isOn
      ? timeOfChange(this, box, added, gone)
      : Math.max(this.t - this.early(this.cue, []), box.gone, 0);
    const options = known(
      given,
      ['from', 'copy'],
      added.length ? `putting ${added[0].title} into ${box.title}` : box.title,
    );
    for (const x of added) box.ever.add(x);
    if (isOn) {
      changeInSight(this, box, { list, added, gone, t, options, isAfterEnd: over.length > 0 });
      return;
    }
    changeOutOfSight(box, { list, added, gone, t });
  },

  /** A message goes on to a piece that takes over its words: the moment at which it is there. */
  land(message, node, t) {
    const d = LAST.move;
    this.flights.push({ from: message, to: node, t, d });
    const now = this.t;
    this.t = t;
    this.leave(message);
    message.seen.keys.at(-1).d = 0;
    this.t = Math.max(now, t);
    return t + d * 0.8;
  },

  /** Taken out of the picture in this very change, to be put back in elsewhere: it never left. */
  taken(x, t) {
    if (!this.justRemoved(x, t)) return false;
    x.seen.keys.length = x.left.key;
    x.left = null;
    return true;
  },

  /**
   * Whether x is in the picture, or was until this very change; then it goes out of what it stood
   * in, to be put in elsewhere.
   */
  takeOver(x, t) {
    if (this.taken(x, t)) return true;
    if (!this.onStage(x)) return this.justDelivered(x, t);
    const from = x.home.parent;
    if (from) {
      const track = from.kids.includes(x) ? from.members : from.extras;
      const without = (list) => list.filter((n) => n !== x);
      // changes that are still to come
      for (const key of track.keys) if (key.t > t) key.to = without(key.to);
      track.key(t, 0, without(track.target(t)));
      from.touched.push(t);
      if (from.def.layout) this.steps.push(t);
    }
    return true;
  },

  /**
   * Gives a kid its place. `staying`: what in it is in the picture already; that sets out at `t`,
   * the kid itself comes at `comes`.
   */
  settle(x, parent, t, comes, visible, options, staying = new Set()) {
    if (x.owner === parent && x.seen.target() === 0) {
      giveHome(x, parent, 0);
      return;
    }
    const all = tree([x]);
    const there = new Set(visible ? [...staying, ...all] : staying);
    const holds = visible || all.some((n) => n !== x && (there.has(n) || this.justRemoved(n, t)));
    this.assignHomes(x, parent, holds ? t : comes, there, null);
    if (!visible) {
      if (holds && comes > t) x.seen.key(t, 0, 0);
      this.arrive(x, comes, options);
    }
  },
};

function timeOfChange(film, box, added, gone) {
  if (!box.def.layout) return Math.max(film.t, box.readyAt);
  const goOn = new Set(tree(added));
  const leaving = tree(gone).filter((n) => !goOn.has(n));
  return Math.max(film.t - film.early(film.cue, leaving), box.readyAt);
}

/** The box is not in the picture now; when it comes again, it holds these and no others. */
function changeOutOfSight(box, { list, added, gone, t }) {
  box.members.key(t, 0, list);
  box.touched.push(t);
  // a part that has been in the picture before had none of these then
  const since = box.homes.length ? t : 0;
  for (const x of added) if (x.maker === box && !x.homes.length) giveHome(x, box, since);
  // or it would come back with the box, in the place of what stands there now
  for (const x of gone) if (x.home?.parent === box) x.seen.key(t, 0, 0);
}

function changeInSight(film, box, { list, added, gone, t, options, isAfterEnd }) {
  const { layout } = box.def;
  const staying = new Set(
    tree(added).filter((n) => film.standsOrJustLeft(n, t) || film.justDelivered(n, t)),
  ); // it goes there in full view
  const coming = added.map((x) => ({ x, visible: film.takeOver(x, t) }));
  for (const { x, visible } of coming) if (!visible) takeOverWithin(film, x, staying, gone, t);
  box.members.key(t, 0, list);
  box.touched.push(t);
  if (film.cue && !layout && gone.length > added.length) film.cue.shrinks = true;

  const changed = [...added, ...gone];
  // a part that says itself where it is (`rect`) moves nobody
  const moves = changed.length ? changed.some((x) => !x.def.rect) : layout;
  if (layout && moves) film.steps.push(t);
  if (layout && gone.length && !added.length) film.closesUpAt.add(t);
  // what goes into one that comes has not left
  for (const x of gone) if (x.home?.parent === box && !staying.has(x)) film.fade(x, t);

  const d = film.still
    ? 0
    : film.way('arrange', box, LAST.move, (from, long) => fastest(film, from, long), t);
  const { moveSeconds } = film;
  film.moveSeconds = Math.max(moveSeconds, d);
  film.setPace(t, d);
  settleInTurn(film, box, coming, { list, staying, t, options, isAfterEnd });
  // what one part gives and another gets is one move
  if (coming.some(({ visible }) => visible) || staying.size) film.closesUpAt.delete(t);
  film.moveSeconds = moveSeconds;
  if (moves) film.note(box, t, d, 'arrange');
  if (layout && moves && !film.still) film.occupy(t + d, 'the move of the parts');
}

/**
 * What is in the picture already and stands in something that comes goes out of what it stood in.
 */
function takeOverWithin(film, node, staying, gone, t) {
  for (const x of within(node)) {
    if (!staying.has(x)) takeOverWithin(film, x, staying, gone, t);
    else if (film.onStage(x) && !gone.some((g) => x.within(g))) film.takeOver(x, t);
  }
}

function settleInTurn(film, box, coming, { list, staying, t, options, isAfterEnd }) {
  const makesRoom =
    list.length > 1 && box.def.arrange && coming.some(({ x }) => !x.def.rect) && !film.still;
  const wait = makesRoom ? AFTER_ROOM_S : 0;
  const step = secondsBetween(film, coming.length);
  coming.forEach(({ x, visible }, i) => {
    // what has struck the one before it does not become the next one
    const how = isAfterEnd ? options : howItComes(film, box, x, visible, options);
    // what comes from somewhere is long enough on its way
    const from = how.from ? Math.max(t, film.t) : t + wait;
    film.settle(x, box, t, visible ? t : from + step * i, visible, how, staying);
    if (!visible && !how.from && box.def.layout) film.planEntrance(x, t + step * i, t);
  });
}

/** What comes in as a message arrives here is what that has turned into. */
function howItComes(film, box, x, visible, options) {
  if (typeof options.from === 'function') return { ...options, from: options.from(x) };
  // what says itself where it is (`rect`) is written there, as a line in a terminal
  if (visible || options.from || x.def.overlay || x.def.rect) return options;
  const from = film.delivered(box);
  return from ? { ...options, from } : options;
}
