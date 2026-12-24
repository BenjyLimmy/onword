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
  for (const focus of film.focuses) {
    const e = envelope(clock.t, focus.from, focus.until);
    if (e <= 0 || isBright(node, focus.things) || isAbout(node, focus)) continue;
    loss += e;
    own ||= focus.things.some((x) => x !== whole && x.within(whole));
  }
  if (!loss) return 0;
  const pointed = own
    ? markOn(film, node)
    : strongest(film.marks.filter((mark) => mark.owner === whole));
  return Math.min(loss, 1) * (1 - Math.max(changing(node), pointed));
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
 * The sentence is about it: it changes in it, or is named. A layout is only its own frame and
 * label.
 */
function isAbout(node, focus) {
  for (let n = node; n; n = holderAt(n))
    if (focus.about.has(n) && (n === node || !n.def.layout)) return true;
  return (
    !!node.ends?.length && node.ends.every((e) => isBright(e, focus.things) || isAbout(e, focus))
  );
}

/** How far a thing is changing with a value now, or what it stands in. */
function changing(node) {
  let most = 0;
  for (let n = node; n && !n.def.layout; n = holderAt(n))
    for (const [from, until] of n.changes ?? []) {
      if (clock.t <= from - 0.2 || clock.t >= until + 0.35) continue;
      const come = clamp((clock.t - from + 0.2) / 0.2);
      most = Math.max(most, come * (1 - clamp((clock.t - until) / 0.35)));
    }
  return smooth(most);
}

export function noteChanges(film) {
  for (const node of film.nodes) {
    if (!node.names.some((name) => node.tracks[name].live)) continue;
    clock.watch = new Set();
    setClock(film.duration, true);
    node.read();
    if (clock.watch.size) node.changes ??= [];
    for (const value of clock.watch) node.changes.push(...value.changes);
    clock.watch = null;
  }
}
