// A new picture: what stays travels to its place there, the rest leaves or enters.

import { rig } from '../part/index.js';
import { site } from '../problems.js';
import { LAST, STAND, TRAVEL } from '../time/index.js';
import { cut, fly, HOME, isAway } from './camera.js';
import { secondsBetween } from './coming.js';
import { fastest } from './travel-time.js';
import { each, giveHome, repeated, successor, tree, within } from './tree.js';

/** New things come so long after the others set out, or after the old picture begins to leave. */
const AFTER_MOVES_S = 0.45;
const AFTER_LEAVING_S = 0.25;

export const showing = {
  /** `isAgain`: the author says that it comes back on purpose, so that check does not remark on it. */
  show(given, { isAgain = false } = {}) {
    const things = given.map(successor);
    if (!this.still && (!this.cue || this.cue.word === '(end)')) {
      // nobody speaks: what was sent or changed last is seen first
      const seen = this.went || this.cue ? this.actionEnd + STAND : 0;
      this.t = Math.max(this.t, seen, this.goesFrom());
    }
    this.beat();
    const { cue } = this;
    const word = cue ? Math.max(this.t, cue.t) : this.t;
    const extra = things.filter((x) => x.def.overlay || x.def.attach || x.owner);
    const parts = things.filter((x) => !extra.includes(x));
    const root = parts.length > 1 ? rig.row(...parts) : (parts[0] ?? null);
    if (root && toldTwice(this, root)) return;

    const { picture, before, staying, entering } = replacePicture(this, root);
    const { t } = picture;
    picture.isAgain = isAgain;
    picture.stays = this.overlays.filter((x) => staysTied(x) && !things.includes(x));
    const wait = waitForNew(this, before, staying);
    enterInTurn(this, entering, t, wait);
    this.moveSeconds = LAST.move;
    const placed = [...staying].filter((n) => n.def.layout !== true).concat(entering);
    const end = Math.max(t, ...placed.map((n) => n.ready));
    this.t = Math.max(t + wait, word);
    if (cue) Object.assign(cue, { went: true, shows: false, before: 0 });
    for (const x of extra) this.add(x);
    revealWaiting(this);
    finishShow(this, t, end);
  },

  /** Gives a thing and its kids their home in the new picture; what is on stage travels there. */
  assignHomes(node, parent, t, staying, entering) {
    const moves = node.homes.length === 0 || node.home.parent !== parent;
    // a piece that was taken off where it still belongs stays away
    const stays = staying.has(node) || (moves && this.taken(node, t));
    if (moves) {
      moveHouse(this, node, parent, t, stays);
    } else if (node.home.d && node.home.t === t && this.moveSeconds > node.home.d) {
      // it set out just before the picture changed: one pace for all
      node.home.d = this.moveSeconds;
      node.ready = Math.max(node.ready, t + this.moveSeconds);
    }
    if (node.def.layout) keepPaceOfFrame(node, t, this.moveSeconds);
    if (!stays) comeInto(node, parent, t, entering);
    for (const kid of within(node)) this.assignHomes(kid, node, t, staying, entering);
  },

  /** The picture was one part; from here it is the first of a row. */
  wrap() {
    const old = this.root;
    const row = rig.row(old);
    const { ready } = old;
    this.root = row;
    this.assignHomes(row, null, this.t, new Set(tree([old])), null);
    old.ready = ready; // it makes room, it does not arrive
    row.seen.first = 1;
    const now = this.pictures.at(-1);
    now.roots ??= [];
    now.roots.push({ t: this.t, root: row });
    this.steps.push(this.t);
  },

  /** What is tied to a thing that left the picture leaves with it. */
  untie(t) {
    for (const x of this.overlays) {
      if (!x.homes.length || x.seen.target() === 0) continue;
      // a sequence says itself what goes between its lanes
      const lanes = x.ends.every((e) => e.home?.parent?.def.lanes);
      if (!lanes && x.ends.every((e) => this.onStage(e))) continue;
      x.seen.key(t, this.still ? 0 : LAST.untie, 0);
      x.gone = t + LAST.untie;
      x.waits = lanes;
      x.dismissed = null;
    }
  },
};

function toldTwice(film, root) {
  const twice = repeated(root);
  if (twice) {
    film.problem(
      `${twice.title} is in this picture twice`,
      'show it once; a second one is a second part',
    );
  }
  return !!twice;
}

/** Puts the new picture in the place of the old one. What is new in it is still out of sight. */
function replacePicture(film, root) {
  const { cue, root: old } = film;
  const before = tree(old ? [old] : []).filter((n) => film.onStage(n));
  const next = new Set(tree(root ? [root] : []));
  const leaving = before.filter((n) => !next.has(n));
  const t = film.t - film.early(cue, leaving);
  const staying = root ? stayingIn(film, root, t) : new Set();
  const last = lastRoot(film);
  const [lines, rests] = [film.lines.length, film.rests.length];
  const picture = { t, root, site: site(), cue, went: cue?.went, stay: [...staying], lines, rests };
  if (last && !next.has(last)) picture.last = last;
  for (const one of film.docked) {
    if (next.has(one.node) && !staying.has(one.node)) one.until = Math.min(one.until, t);
  }
  endAttention(film, picture);

  film.root = root;
  film.pictures.push(picture);
  film.steps.push(t);
  const speedAt = (from, d) => fastest(film, from, d);
  film.moveSeconds =
    film.still || !staying.size ? LAST.move : film.way('show', null, TRAVEL.picture, speedAt, t);
  const entering = [];
  if (root) film.assignHomes(root, null, t, staying, entering);
  const goes = old && old !== root && !(root && staying.has(old));
  const fading = goes ? fadeOld(film, old, t, root && !staying.size) : null;
  const left = before.filter((n) => !film.onStage(n));
  for (const n of left) n.gone = t + (film.still ? 0 : LAST.swap);
  Object.assign(picture, { left, d: film.moveSeconds, fading, leaving: goes ? [old] : [] });
  film.untie(t);
  return { picture, before, staying, entering };
}

/** What of the new picture is there already. */
function stayingIn(film, root, t) {
  const staying = new Set();
  each(root, (n) => {
    if (film.justDelivered(n, t)) each(n, (k) => staying.add(k));
    else if (film.standsOrJustLeft(n, t)) staying.add(n);
  });
  return staying;
}

/** What the last picture was in the end, also when it has been taken away. */
function lastRoot({ pictures }) {
  const last = pictures.at(-1);
  return last?.roots?.at(-1).root ?? last?.root;
}

/** What was held for the last picture ends with it: marks, a focus, the camera close to a thing. */
function endAttention(film, picture) {
  const { t, stay } = picture;
  for (const held of [...film.marks, ...film.focuses]) {
    if (held.hold && held.until === Infinity) held.until = t;
  }
  picture.kept = film.docked.filter((one) => one.until > t);
  if (stay.length || film.still) {
    if (film.camera.target() !== HOME) fly(film, t, HOME);
  } else if (isAway(film, t)) {
    cut(film, picture, HOME);
  }
}

/** Takes the old picture away; where nothing stays, its parts leave each by itself. */
function fadeOld(film, old, t, nothingStays) {
  old.seen.key(t, film.still ? 0 : LAST.swap, 0);
  if (!nothingStays || film.still) return null;
  const things = solidParts(old);
  return things.length > 1 ? { key: old.seen.keys.at(-1), things } : null;
}

function solidParts(node) {
  if (!node.def.layout || node.framed || node.def.lanes) return [node];
  return within(node).flatMap(solidParts);
}

/** A line stays as long as both its ends do. */
const staysTied = (x) =>
  x.def.name === 'link' && x.homes.length > 0 && x.seen.target() !== 0 && !x.passing;

function waitForNew(film, before, staying) {
  if (!before.length || film.still) return 0;
  return staying.size ? AFTER_MOVES_S : AFTER_LEAVING_S;
}

function enterInTurn(film, entering, t, wait) {
  const step = secondsBetween(film, entering.length);
  entering.forEach((n, i) => {
    film.enter(n, t + wait + step * i, { isPicture: true });
    film.planEntrance(n, t + step * i, t);
  });
}

function revealWaiting(film) {
  const stands = (end) => film.onStage(end) && !end.home.parent?.def.lanes;
  for (const x of film.overlays) {
    if (!x.waits || !x.ends.every(stands)) continue;
    x.waits = false;
    film.reveal(x);
  }
}

function finishShow(film, t, end) {
  film.t = film.still ? t : Math.max(end, film.t);
  if (!film.still) {
    film.occupy(film.t, 'the new picture');
    film.changedAt = film.t;
    film.arrived();
  }
  film.note(null, t, film.t - t, 'show');
}

function moveHouse(film, node, parent, t, stays) {
  // a scene stays where it is, whatever comes to stand on it
  const d = stays && !film.still && !node.def.scene ? secondsToMove(film, node, parent) : 0;
  const isHeld = !!node.held && !!parent?.extras.target().includes(node);
  giveHome(node, parent, t, d, !!parent && (!!parent.def.small || isHeld));
  if (stays && !node.def.scene) {
    node.ready = Math.max(node.ready, t + d);
    film.note(node, t, d, 'move');
  }
}

/** A card that goes from one list into another has a way to go. */
function secondsToMove(film, node, parent) {
  const from = node.home?.parent;
  const isBetweenLists = node.def.card && parent && from && !parent.def.layout && !from.def.layout;
  return isBetweenLists ? Math.max(LAST.far, film.moveSeconds) : film.moveSeconds;
}

/** A frame that comes, or folds, as the picture changes takes as long as that. */
function keepPaceOfFrame(node, t, seconds) {
  for (const name of ['label', 'folded']) {
    for (const key of node.tracks[name]?.keys ?? []) {
      if (key.t === t && key.d === LAST.move) key.d = seconds;
    }
  }
}

function comeInto(node, parent, t, entering) {
  const isLoose = !parent || parent.def.layout;
  if (isLoose) {
    if (node.def.layout && !node.framed) {
      node.seen.key(t, 0, 1);
    } else if (entering) {
      entering.push(node);
      node.seen.key(t, 0, 0); // out of sight until it enters
    }
  }
  const comesWithParent = !isLoose || (!entering && !node.def.layout && parent);
  if (comesWithParent && node.seen.target() === 0 && !node.owner) node.seen.key(t, 0, 1);
  node.shown = Math.min(node.shown, t);
}
