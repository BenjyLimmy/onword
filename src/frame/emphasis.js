// How far a thing sinks towards the ground under a focus.
import { holderAt, standsIn } from '../part/index.js';
import { clamp, clock, setClock, smooth } from '../time/index.js';

import { envelope } from './showing.js';

const strongest = (list) =>
  Math.max(0, ...list.map(({ from, until }) => envelope(clock.t, from, until)));

export const markOn = (film, node) => strongest(film.marks.filter((mark) => mark.target === node));

/** A part may be quiet by itself (an old message); a focus on it, or a mark, brings it back. */
export function dim(film, node) {
  let own = 0;
  for (let n = node; n && !n.def.layout; n = holderAt(n))
    if (n.def.dim) own = Math.max(own, n.def.dim.call(n, n.read()));
  if (!own) return 0;
  const lit = strongest(film.focuses.filter((focus) => isBright(node, focus.things)));
  return own * (1 - Math.max(lit, markOn(film, node)));
}

/** The colours a node lives in: a terminal has its own. */
export const scopeOf = (node) => {
  for (let n = node.nodes?.[0] ?? node; n; n = holderAt(n)) if (n.def.scope) return n.def.scope;
  return undefined;
};

/** From 0, as bright as it is, to 1, as quiet as a thing gets. */
export function quiet(film, node) {
  const whole = wholeOf(node);
  let loss = 0;
  let own = false; // the focus is on pieces of this very part
  const inFocus = [];
  for (const focus of film.focuses) {
    const e = envelope(clock.t, focus.from, focus.until);
    if (e <= 0 || isBright(node, focus.things) || isAbout(node, focus)) continue;
    loss += e;
    inFocus.push(...focus.things);
    own ||= focus.things.some((x) => x !== whole && x.within(whole));
  }
  if (!loss) return 0;
  const pointed = own
    ? markOn(film, node)
    : strongest(film.marks.filter((mark) => mark.owner === whole));
  return Math.min(loss, 1) * (1 - Math.max(changing(node, inFocus), pointed));
}

function wholeOf(node) {
  let whole = node;
  for (let up = holderAt(node); up && !up.def.layout && !up.def.overlay; up = holderAt(up))
    whole = up;
  return whole;
}

function isBright(node, things) {
  if (node.ends?.length && node.ends.every((e) => isBright(e, things))) return true;
  if (node.def.overlay) return things.includes(node);
  for (let n = node; n; n = holderAt(n)) if (things.some((x) => isSame(x, n))) return true;
  return !!node.def.layout && things.some((x) => standsIn(x, node));
}

/**
 * Whether a focus on `thing` is one on this node: on itself, as one of several, or on what it is a
 * copy of.
 */
const isSame = (thing, node) =>
  thing === node ||
  thing.nodes?.includes(node) ||
  thing === node.src ||
  thing.copies?.includes(node);

/**
 * What tells a thing from those in focus: itself, and what it stands in without them. What happens
 * to a whole board happens to the plate in focus as much as to the one beside it.
 */
function apartFrom(things, node) {
  const list = [node];
  for (let n = holderAt(node); n && !isRound(n, things); n = holderAt(n)) list.push(n);
  return list;
}

const isRound = (node, things) => things.some((x) => x !== node && x.within(node));

/**
 * The sentence is about it: it changes in it, or is named. A layout is only its own frame and
 * label.
 */
function isAbout(node, focus) {
  if (
    apartFrom(focus.things, node).some((n) => focus.about.has(n) && (n === node || !n.def.layout))
  )
    return true;
  return (
    !!node.ends?.length && node.ends.every((e) => isBright(e, focus.things) || isAbout(e, focus))
  );
}

/** Where the rule of a curve is read once, to see which values it reads. */
const PROBE_X = 1;

/** How far a thing is changing now, by itself or with a value, or what it stands in; `things`: those in focus. */
function changing(node, things) {
  let most = 0;
  for (const n of apartFrom(things, node)) {
    if (n.def.layout) break;
    const hasThem = isRound(n, things);
    for (const [from, until, piece] of n.changes ?? []) {
      if (hasThem && piece) continue;
      if (clock.t <= from - 0.2 || clock.t >= until + 0.35) continue;
      const come = clamp((clock.t - from + 0.2) / 0.2);
      most = Math.max(most, come * (1 - clamp((clock.t - until) / 0.35)));
    }
  }
  return smooth(most);
}

/**
 * The values that a part depends on: in its props, in the rule of a curve, in its own drawing.
 * `clock`: whether its drawing reads the time.
 */
function followed(film, node) {
  const values = new Set();
  let clocked = false;
  clock.watch = values;
  try {
    const s = node.read();
    for (const name of node.names) if (node.kinds[name] === 'shape') s[name]?.(PROBE_X);
    if (node.def.name === 'custom') {
      const pen = film.pen();
      pen.start();
      const { t } = s;
      const timed = Object.defineProperty({ ...s }, 't', {
        get() {
          clocked = true;
          return t;
        },
      });
      node.def.draw.call(node, pen, timed);
    }
  } catch {
    // told when it is drawn
  }
  clock.watch = null;
  return { values, clocked };
}

/**
 * Writes down for each part which values it follows, when it changes with them, and what goes on
 * in it by itself.
 */
export function noteChanges(film) {
  for (const flow of film.flows) flow.until = Math.min(flow.until, film.duration);
  setClock(film.duration, true);
  for (const node of film.nodes) {
    const { values, clocked } = followed(film, node);
    node.follows = values;
    node.flows = film.flows.filter(
      ({ value, node: on, rate }) => rate && (on === node || values.has(value)),
    );
    if (clocked) node.flows.push({ node, clock: true, t: 0, until: film.duration, cue: null });
    if (!values.size) continue;
    node.changes ??= [];
    for (const value of values) node.changes.push(...value.changes);
  }
}
