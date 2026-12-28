// How a thing comes into the picture: by itself, or out of other things.

import { LAST, out, TRAVEL } from '../time/index.js';
import { landingOf } from './landing.js';
import { giveHome, successor } from './tree.js';

/** Between the first and the last of several things that come one after the other. */
const MOST_STAGGER_S = 0.4;
/** What comes off a line has its pace already: its highest one, as a multiple of the mean, and that only at its start. */
const FROM_A_LINE = 1.5;
/** A line that began to leave so shortly ago stays. */
const HARDLY_LEFT_S = 1.5;
/** What comes round words begins when these are nearly at their place, and ends so long after. */
const AROUND_S = 0.3;
const NEARLY_THERE = 0.76;

export const coming = {
  add(x, options = {}) {
    if (x.def.overlay) {
      x.passing = false;
      return this.reveal(x);
    }
    if (x.def.attach) return this.attach(x, x.target, { side: x.side ?? x.def.attach, ...options });
    if (x.owner && x.seen.target() === 0 && x.owner.kids.includes(x)) {
      return revealPiece(this, x, options);
    }
    if (this.onStage(x)) {
      this.problem(
        `${x.title} is already in the picture`,
        options.from
          ? 'to compare the two, lay one on the other: b.layOn(a); from is for something new'
          : 'leave this add out, or remove it first',
      );
      return x;
    }
    if (!this.root) {
      this.show([x]);
      return x;
    }
    if (!this.root.def.layout || this.root.framed) {
      const { t } = this;
      this.t = t - this.early(this.cue, []);
      this.wrap();
      this.t = t;
    }
    this.root.grown = true;
    this.root.setKids([...this.root.kids, x], options);
    return x;
  },

  /** A line comes, as soon as both its ends are there. */
  reveal(given) {
    const x = successor(given);
    if (x.dismissed && this.t - x.dismissed.t < HARDLY_LEFT_S) takeBackDismissal(this, x);
    x.dismissed = null;
    const missing = x.ends.find((e) => !this.onStage(e));
    if (missing) return this.shownWithout(missing, x);
    if (x.homes.length && x.seen.target() !== 0) return x;
    const { landing, went, lead } = this.cue ?? {};
    // what is sent on it has to land at the word
    const ahead = landing && !went && landing.on.has(this.nodes.indexOf(x)) ? lead : 0;
    const start = Math.max(this.t - ahead, ...x.ends.map((e) => e.readyAt));
    if (!x.homes.length) giveHome(x, null, start);
    this.enter(x, start);
    return x;
  },

  /** Tells that x cannot come before what it belongs to, and leaves it out. */
  shownWithout(missing, x) {
    this.problem(
      `${x.title} is shown while ${missing.title} is not in the picture`,
      `show ${missing.title} first`,
    );
    x.told = true;
    return x;
  },

  enter(node, t, { isPicture } = {}) {
    node.shown = Math.min(node.shown, t);
    if (this.still) {
      node.seen.key(t, 0, 1);
      return;
    }
    const d = secondsToEnter(this, node, t);
    node.seen.key(t, 0, 0).key(t, d, 1, out);
    node.ready = Math.max(node.ready, t + d);
    this.note(node, t, d, 'enter');
    this.toRead(node, node.ready);
    if (d) this.sound('arrive', t, 1, isPicture);
    node.def.entered?.call(node, t);
  },

  /** The author speaks of a piece that was only the place of some words so far: it comes into the film now. */
  askedFor(piece) {
    piece.isOnlyPlace = false;
    this.events = this.events.filter((e) => e.node !== piece);
    this.note(piece, this.t, 0, 'enter');
  },

  /**
   * Once everything has its place, the entrance is timed anew: as soon after `from` as its place is
   * free. `held`: only the frame round its owner has to be ready for it.
   */
  planEntrance(node, from, t, held = false) {
    if (this.still) return;
    const { cue } = this;
    const keys = node.seen.keys.slice(-2);
    const event = this.events.findLast((e) => e.node === node && e.kind === 'enter');
    if (!event || keys.length !== 2 || keys[1].t !== event.t) return;
    this.entrances.push({
      node,
      from,
      t,
      held,
      cue,
      went: cue?.went,
      least: cue?.ahead && !cue.quiet ? cue.at : 0,
      keys,
      event,
      sound: this.sounds.at(-1),
      home: node.home,
    });
  },

  /**
   * Enters, by itself or as what other things turn into:
   * these go at the word, whatever sets out before it.
   */
  arrive(x, t, { from, copy } = {}) {
    if (!from) {
      this.enter(x, t);
      return;
    }
    const cue = this.cue ?? {};
    const { went } = cue;
    cue.went = true;
    try {
      this.comeOutOf(x, t, from, copy);
    } finally {
      cue.went = went;
    }
  },

  comeOutOf(x, t, from, copy) {
    const sources = [from]
      .flat()
      .filter((s) => !s.isNothing)
      .flatMap((s) => s.nodes ?? [s]);
    const d = this.way('flight', x, LAST.move, () => fastestInto(this, x), t);
    const start = Math.max(t, ...sources.map((s) => (this.onStage(s) ? s.readyAt : 0)));
    // it has its place, and comes only when what it is made of has arrived
    if (start > t) x.seen.key(t, 0, 0);
    if (x.def.from) comeInPieces(this, x, sources, start, copy);
    else comeInOnePiece(this, x, sources, start, d, copy);
  },
};

/** Seconds between two of `count` things that come one shortly after the other. */
export const secondsBetween = (film, count) =>
  film.still ? 0 : Math.min(LAST.stagger, MOST_STAGGER_S / Math.max(count - 1, 1));

/** A piece of a part that was hidden until now. */
function revealPiece(film, x, options) {
  const { owner } = x;
  if (!film.onStage(owner)) {
    x.seen.key(Math.max(film.t, 0), 0, 1);
    return x;
  }
  const start = Math.max(film.t, owner.readyAt);
  if (!x.homes.length) giveHome(x, owner, start);
  film.arrive(x, start, options);
  return x;
}

/** A line that had hardly left stays. */
function takeBackDismissal(film, x) {
  const { t, keys } = x.dismissed;
  x.seen.keys.length = keys;
  x.gone = -1;
  film.events = film.events.filter((e) => !(e.passing && e.node === x && e.t === t));
}

function secondsToEnter(film, node, t) {
  let d = node.def.enters ?? LAST.enter;
  if (typeof d === 'function') d = d.call(node);
  return d === 'long' ? film.long(t) : d;
}

function isThere(film, x, source) {
  if (film.onStage(source)) return true;
  film.problem(
    `${x.title} comes from ${source.title}, which is not in the picture`,
    `show ${source.title} first`,
  );
  return false;
}

function noteArrival(film, x, start, d, soundAt) {
  x.ready = Math.max(x.ready, start + d);
  x.shown = Math.min(x.shown, start);
  film.note(x, start, d, 'enter');
  film.toRead(x, start + d);
  film.sound('arrive', soundAt);
}

/** Its own pieces travel, each to its place. */
function comeInPieces(film, x, sources, start, copy) {
  const there = sources.filter((s) => isThere(film, x, s));
  for (const s of copy ? [] : there) film.goInto(s, start);
  x.seen.key(start, 0, 1);
  noteArrival(film, x, start, 1, start);
  x.def.from.call(x, there, start);
}

/**
 * Each source flies to its place and turns into it there. Words that x says too go to their place
 * in x, and stand there while the rest of it comes round them.
 */
function comeInOnePiece(film, x, sources, start, d, copy) {
  const there = sources.filter((s) => isThere(film, x, s));
  const seats = there.map((s) => (s.def.letters ? wordsIn(x, s.text) : null));
  const isWhole = seats.includes(x);
  const stays = !isWhole && seats.some(Boolean) ? AROUND_S : 0;
  there.forEach((s, i) => {
    film.flights.push({ from: s, to: x, seat: seats[i], t: start, d, stays, copy });
    if (!copy) film.goInto(s, start);
  });
  if (isWhole) x.seen.key(start, 0, 0).key(start + d, 0, 1);
  else
    x.seen.key(start, 0, 0).key(start + d * NEARLY_THERE, d * (1 - NEARLY_THERE) + stays, 1, out);
  noteArrival(film, x, start, d + stays, start + d * 0.6);
}

/** The first thing that is not null when fn is called with each of the list in turn, or null. */
function firstOf(list, fn) {
  for (const one of list) {
    const found = fn(one);
    if (found) return found;
  }
  return null;
}

/**
 * These words in a thing: x itself, a piece of it, or null. What it gives has `letters`. A piece that
 * is made for this only says where the words stand: it is none of the things of the film.
 */
export function wordsIn(x, words) {
  if (!words) return null;
  if (x.def.layout) return firstOf(x.kids, (kid) => wordsIn(kid, words));
  if (x.def.letters && x.text === words) return x;
  const known = new Set(x.ever);
  const piece = x.def.find?.call(x, words);
  if (!piece?.def?.letters) return null;
  if (piece !== x && !known.has(piece)) piece.isOnlyPlace = true;
  return piece;
}

/** The highest speed of what flies into x. */
function fastestInto(film, x) {
  const flights = film.flights.filter((f) => f.to === x && f.start);
  return Math.max(
    0,
    ...flights.map((f) =>
      film.at(f.t + f.d, () =>
        speedOf(
          f,
          landingOf(f, (n) => film.place(n)),
        ),
      ),
    ),
  );
}

function speedOf(flight, end) {
  const { start } = flight;
  const across = end.x + (end.w * end.k) / 2 - start.x - (start.w * start.k) / 2;
  const down = end.y + (end.h * end.k) / 2 - start.y - (start.h * start.k) / 2;
  return (Math.hypot(across, down) * (flight.dir ? FROM_A_LINE : TRAVEL.peak)) / flight.d;
}
