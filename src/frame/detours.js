// Ways of things that move when a picture is rearranged. One whose straight way leads over words or
// another thing goes along one axis first, then along the other; where that is not clear either, it
// goes out and comes in at its new place.
import { FARTHEST, setClock } from '../time/index.js';
import { departures, groupsOf, isInLayouts } from './departures.js';
import { holdersAt } from './homes.js';

/** Moments looked at on the way. */
const SAMPLES = 9;
const MAY_TOUCH_PX = 10;

/**
 * A way is changed when it covers more than this: the depth of the overlap in px, summed over the
 * moments.
 */
const WORTH = 30;

/** How much a covered title counts, and a thing that sticks out of the frame it stays in. */
const TITLE_WEIGHT = 2;
const STICKS_OUT = 0.5;

/**
 * What goes less far than the first keeps its way; less far than the second, it does not go out.
 */
const NEAR_PX = 100;
const FAR_PX = 250;

/** A larger thing does not go out: that would be a change of picture. */
const LARGE_SHARE = 0.15;

/** A crossing that lasts longer is reported. */
const LEFT_S = 0.3;

const lengthOf = ([x, y]) => Math.hypot(x, y);

const overlap = (a, b) => {
  const across = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const down = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return Math.max(0, Math.min(across, down) - MAY_TOUCH_PX);
};

const stickingOut = (a, b) =>
  Math.max(0, Math.max(b.x0 - a.x0, b.y0 - a.y0, a.x1 - b.x1, a.y1 - b.y1) - MAY_TOUCH_PX);

const boxRoundBoth = (a, b) =>
  a && b
    ? {
        p: 1,
        x0: Math.min(a.x0, b.x0),
        y0: Math.min(a.y0, b.y0),
        x1: Math.max(a.x1, b.x1),
        y1: Math.max(a.y1, b.y1),
        title: a.title && b.title && boxRoundBoth(a.title, b.title),
      }
    : (a ?? b);

export function clearWays(film, view) {
  const things = film.nodes.filter(
    (node) =>
      isInLayouts(node) &&
      (!node.def.layout || node.tracks.label.first || node.tracks.label.keys.length),
  );
  const look = looker(film.pen(), view);
  film.crossings = [];
  for (const moves of departures(film)) {
    const change = changeAt(film, view, look, things, moves);
    const movers = change.groups
      .filter((group) => lengthOf(group.way) > NEAR_PX)
      .sort((a, b) => a.size - b.size);
    if (!movers.length) continue;
    // too far to be followed: out here, in there
    for (const group of movers)
      if (lengthOf(group.way) > FARTHEST) {
        group.done = true;
        send(group, 'hop', true);
      }
    if (!meetSomewhere(change, movers)) continue;
    const { t, d, there } = change;
    change.at = Array.from({ length: SAMPLES }, (_, i) => t + (d * (i + 1)) / (SAMPLES + 1));
    change.known = change.at.map((u) => look(there, u));
    // first those for whom a bend is enough: that may free the way of others
    for (const last of [false, true])
      for (const g of movers) if (!g.done) redirect(change, g, look, last);
    noteCrossings(film, change);
  }
}

function looker(pen, { place, presence, whole }) {
  const look = (node) => {
    const p = presence(node);
    if (p < 0.12) return null;
    const box = (r, k) => ({ p, x0: r.x, y0: r.y, x1: r.x + r.w * k, y1: r.y + r.h * k });
    const r = whole(node);
    const b = box(r, r.k);
    if (node.def.layout) {
      const q = place(node);
      const l = node.def.title.call(node, pen);
      b.title = box({ x: q.x + l.x * q.k, y: q.y + l.y * q.k, w: l.w, h: l.h }, q.k);
    }
    return b;
  };
  return (list, t) => {
    setClock(t);
    return new Map(list.map((n) => [n, look(n)]));
  };
}

function changeAt(film, { presence }, look, things, moves) {
  const { t } = moves[0].way;
  const d = Math.max(...moves.map((move) => move.way.d));
  setClock(t - 0.001);
  const there = things.filter((n) => presence(n) > 0.3);
  const ends = [t - 0.001, t + d + 0.001].map((u) => look(there, u));
  // elsewhere one thing goes somewhere, and that it goes there is what is told
  const shown = film.pictures.some((p) => Math.abs(p.t - t) < 1e-6);
  const own = moves.filter((move) => there.includes(move.n));
  const change = { t, d, there, ends, shown, groups: groupsOf(own, ends, shown) };
  change.before = new Map(there.map((n) => [n, holdersAt(n, t - 0.001)]));
  change.after = new Map(there.map((n) => [n, holdersAt(n, t)]));
  change.resting = new Map();
  return change;
}

function covers({ before, after }, m, n, a, b) {
  if (!a || !b) return 0;
  const p = a.p * b.p;
  const was = before.get(m).includes(n);
  const is = after.get(m).includes(n);
  if (was || is) {
    const out = was && is ? STICKS_OUT * stickingOut(a, b) : 0;
    return b.title ? p * (TITLE_WEIGHT * overlap(a, b.title) + out) : 0;
  }
  if (before.get(n).includes(m) || after.get(n).includes(m))
    return a.title ? TITLE_WEIGHT * p * overlap(a.title, b) : 0;
  return p * overlap(a, b);
}

/** Whether they lie on each other where they rest: then it is meant so. */
function restTogether(change, m, n) {
  const { ends, resting } = change;
  const key = m.id < n.id ? `${m.id} ${n.id}` : `${n.id} ${m.id}`;
  if (!resting.has(key))
    resting.set(
      key,
      ends.some((e) => covers(change, m, n, e.get(m), e.get(n)) > 0),
    );
  return resting.get(key);
}

function meetSomewhere(change, movers) {
  const { there, ends } = change;
  const swept = new Map(there.map((n) => [n, boxRoundBoth(...ends.map((e) => e.get(n)))]));
  const meet = (m, n) =>
    n !== m && covers(change, m, n, swept.get(m), swept.get(n)) > 0 && !restTogether(change, m, n);
  return movers.some((group) => group.list.some((m) => there.some((n) => meet(m, n))));
}

/**
 * How deep the ways of these lie on others and on each other; `boxes`: where they are at each
 * moment.
 */
function costOf(change, list, boxes) {
  let sum = 0;
  for (const [i, all] of change.known.entries())
    for (const [j, m] of list.entries())
      for (const n of change.there) {
        const k = list.indexOf(n);
        if (k >= 0 && k <= j) continue;
        const v = covers(change, m, n, boxes[i].get(m), (k < 0 ? all : boxes[i]).get(n));
        if (v > 0 && !restTogether(change, m, n)) sum += v;
      }
  return sum;
}

function send(group, name, value) {
  for (const move of group.moves) {
    move.way[name] = value;
    if (name === 'hop' && value) move.n.isHopping = true;
  }
}

/**
 * Sends a group another way where its straight one covers too much; only the `last` time may it go
 * out and come in.
 */
function redirect(change, group, look, last) {
  const straight = costOf(change, group.list, change.known);
  if (straight < WORTH) return;
  const tried = (name, value) => {
    send(group, name, value);
    const boxes = change.at.map((u) => look(group.list, u));
    send(group, name, undefined);
    return { name, value, boxes, v: costOf(change, group.list, boxes) };
  };
  const x = tried('bend', 'x');
  const y = tried('bend', 'y');
  const hop = last && mayGoOut(change, group, straight) ? tried('hop', true) : null;
  const way = betterWay(y.v < x.v ? y : x, hop, straight, last);
  if (!way) return;
  group.done = true;
  send(group, way.name, way.value);
  way.boxes.forEach((b, i) => {
    for (const [n, r] of b) change.known[i].set(n, r);
  });
}

const mayGoOut = (change, group, straight) =>
  change.shown &&
  straight > 2 * WORTH &&
  group.size < LARGE_SHARE &&
  lengthOf(group.way) > FAR_PX &&
  !group.list.some((n) => passesOver(change, n));

/** From one frame into another: that it goes there is what the picture tells. */
function passesOver({ t, before, after }, n) {
  const [a, b] = [before, after].map((holders, i) =>
    holders.get(n).find((node) => node !== n && node.framedAt(t - 0.001 + i * 0.001)),
  );
  return a && b && !after.get(n).includes(a) && !before.get(n).includes(b);
}

function betterWay(bend, hop, straight, last) {
  if (bend.v < Math.max(WORTH, straight / 3)) return bend;
  if (!last) return null;
  if (hop?.v < straight * 0.5) return hop;
  return bend.v < straight * 0.6 ? bend : null;
}

/** Keeps what still crosses something for long, for the checks. */
function noteCrossings(film, change) {
  const { d, there, groups, at, known } = change;
  for (const m of groups.flatMap((group) => group.list))
    for (const n of there) {
      if (n === m) continue;
      const times = at.filter((_, i) => {
        const [a, b] = [known[i].get(m), known[i].get(n)];
        return a?.p * b?.p > 0.25 && covers(change, m, n, a, b) > 0;
      });
      if ((times.length * d) / (SAMPLES + 1) <= LEFT_S || restTogether(change, m, n)) continue;
      const isKnown = film.crossings.some(
        (c) => c.who === n && c.over === m && c.times[0] === times[0],
      );
      if (!isKnown) film.crossings.push({ who: m, over: n, times });
    }
}
