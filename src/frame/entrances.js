// When things begin to be seen: as soon as their places are free.
import { inspect } from '../draw/index.js';
import { setClock } from '../time/index.js';
import { isTouching } from './homes.js';

const MOST_LEFT = 0.5;
const MOST_UNDER_WORDS = 0.2;
const TRACE_S = 0.05;

/** More would only cost time. */
const MOST = 60;

export function timeEntrances(film, view) {
  const groups = new Map();
  for (const entrance of film.entrances) {
    entrance.least = Math.max(entrance.least, film.turned(entrance));
    groups.set(entrance.t, [...(groups.get(entrance.t) ?? []), entrance]);
  }
  for (const [t, list] of groups) {
    const ends = list.map((entrance) => entrance.event.t + entrance.event.d);
    const last = Math.max(...ends, t + film.paceAt(t));
    const others = inTheWay(film, list, t);
    const { free, least, apart, meets } = freeFrom(film, view, list, others, t, last);
    list.forEach((entrance, i) => {
      if (entrance.held) delayTo(entrance, Math.max(entrance.least, free[i] ?? last));
      else beginAt(entrance, free[i], least);
    });
    if (apart) leaveFirst(apart, others, (j) => list.filter((_, i) => meets(i, j)));
  }
}

function inTheWay(film, list, t) {
  const now = (x) => Math.abs(x.t - t) < 0.05;
  const busy = new Set();
  for (const event of film.events) {
    if (!event.node || event.node.nodes || event.node.def.overlay || !event.d || !now(event))
      continue;
    if (event.kind === 'arrange') for (const n of event.node.members.target(t)) busy.add(n);
    else if (event.kind === 'move' || event.kind === 'leave') busy.add(event.node);
  }
  for (const picture of film.pictures.filter(now)) for (const n of picture.left ?? []) busy.add(n);
  for (const { root, roots = [], glides = [] } of film.pictures)
    if (glides.some(now)) busy.add(roots.findLast((r) => r.t <= t)?.root ?? root); // all of it moves
  const solid = (node) =>
    // a frame nobody sees is no obstacle, its things are
    node.def.layout && !node.framedAt(t) ? node.members.target(t).flatMap(solid) : [node];
  return [...new Set([...busy].flatMap(solid))]
    .filter((node) => !node.def.rect && !list.some((e) => e.node === node || node.within(e.node)))
    .slice(0, MOST);
}

/**
 * From when on the place of each thing that comes stays free, or null; `least`: seconds that all of
 * them wait.
 */
function freeFrom(film, view, list, others, t, last) {
  const at = (nodes) => nodes.map((n) => ({ ...view.whole(n) }));
  setClock(last + 0.4);
  const goals = at(list.map((e) => e.node));
  const ends = at(others);
  const apart = film.pictures.find(
    (picture) => Math.abs(picture.t - t) < 0.05 && picture.left?.length && !picture.stay.length,
    // a picture that shares nothing with the one before begins in its place while that is still
    // half there
  );
  // where the camera is somewhere else at once, the old things have the places of what is seen then
  const old = apart && wordsAt(view, apart.isCut ? t : t - 0.001);
  const most = apart && allowed(old, wordsAt(view, last + 0.4), goals, ends);
  setClock(last + 0.4);
  const least = others.some((n, i) => view.presence(n) > 0.5 && ends[i].k) ? 0.2 : 0;
  const isTaken = (o, j, i, u) => {
    if (!o || !isTouching(o.box, goals[i])) return false;
    if (apart) return o.p > most[i][j];
    return !o.rests || (others[j].gone >= u && others[j].gone < u + 0.5);
  };
  const free = list.map(() => null);
  for (let u = t; u < last + 0.3; u += 0.04) {
    setClock(u);
    const there = others.map((n, i) => stateOf(view, n, ends[i]));
    list.forEach((e, i) => {
      if (there.some((o, j) => isTaken(o, j, i, u))) free[i] = null;
      else free[i] ??= u;
      if (free[i] !== null && free[i] <= u && !framedIn(view, e.node)) free[i] = null;
    });
    if (u > t + 0.8 && !free.includes(null)) break;
  }
  // a cut of the camera brings what stood somewhere else to the same place on the screen
  const meets = (i, j) => apart.isCut || isTouching(ends[j], goals[i]);
  return { free, least, apart, meets };
}

/**
 * An old picture goes before the first new thing begins in its place: two drawings full of lines on
 * each other cannot be read, however pale they are. Only a trace of it is left then, for no more than
 * a glance, so that the frame is never empty. When that thing begins, has been found before.
 */
function leaveFirst({ leaving = [], t }, others, comeAt) {
  for (const node of leaving) {
    const key = node.seen.keys.find((one) => one.to === 0 && one.d && one.t >= t);
    const own = others.flatMap((other, j) => (other.within(node) ? comeAt(j) : []));
    const first = Math.min(...own.map(({ event }) => event.t));
    if (key && first > key.t) key.d = Math.min(key.d, first - key.t + TRACE_S);
  }
}

function stateOf(view, node, end) {
  const p = view.presence(node);
  if (!(p > 0.1)) return null;
  const box = view.whole(node);
  // what fills the screen makes room by getting smaller where it stands
  const shrinks = node.def.wide && box.h * box.k > end.h * end.k + 6;
  const rests = !shrinks && Math.hypot(box.x - end.x, box.y - end.y) < 6;
  return box.k ? { box, p, rests } : null;
}

const wordsAt = (view, t) =>
  view
    .drawn(t, false)
    .flatMap(({ op, window }) => (op ? inspect([op], window) : []))
    .filter((i) => i.kind === 'text' && i.alpha > 0.3)
    .map((i) => ({ x: i.x0, y: i.y0, w: i.x1 - i.x0, h: i.y1 - i.y0, k: 1 }));

/**
 * How much of each old thing may be left when a new one begins: no word is read through another.
 */
function allowed(old, fresh, goals, ends) {
  const within = (words, boxes) => boxes.map((r) => words.filter((w) => isTouching(w, r)));
  const were = within(old, ends);
  return within(fresh, goals).map((will) =>
    were.map((was) =>
      was.some((a) => will.some((b) => isTouching(a, b))) ? MOST_UNDER_WORDS : MOST_LEFT,
    ),
  );
}

/** Whether every frame round it is already as large as it has to be for this thing. */
function framedIn({ place, extent, presence }, node) {
  const a = place(node);
  for (let up = node.home?.parent; up; up = up.home?.parent) {
    if (!up.framed || !(presence(up) > 0.5)) continue;
    const f = extent(up);
    const right = a.x + a.w * a.k > f.x + f.w * f.k - 6;
    const below = a.y + a.h * a.k > f.y + f.h * f.k - 6;
    if (a.x < f.x - 1 || a.y < f.y - 1 || right || below) return false;
  }
  return true;
}

function soundAt(entrance, t) {
  if (entrance.sound?.kind === 'arrive') entrance.sound.t = t;
}

function delayTo(entrance, t) {
  if (t <= entrance.event.t + 0.1) return;
  entrance.keys[1].t = t;
  entrance.event.t = t;
  soundAt(entrance, t);
}

/** `free`: when its place is, or null; `least`: seconds that it waits at least. */
function beginAt(entrance, free, least) {
  const [zero, rise] = entrance.keys;
  const end = rise.t + rise.d;
  const at = Math.max(entrance.from + least, free ?? end - 0.25);
  const usual = entrance.node.def.enters === undefined;
  const wanted = usual ? Math.min(at, Math.max(end - 0.25, free ?? 0)) : Math.max(at, rise.t);
  const start = Math.max(entrance.least, wanted);
  const d = Math.max(0.25, usual ? Math.min(rise.d, end - start) : end - start);
  zero.t = Math.min(zero.t, start); // out of sight until then
  rise.t = start;
  rise.d = d;
  entrance.event.t = start;
  entrance.event.d = d;
  soundAt(entrance, start);
  if (!entrance.home || entrance.home.d) return;
  for (const kid of entrance.node.members.target(entrance.home.t))
    sooner(kid, entrance.home.t, start);
  if (entrance.home.t > start) entrance.home.t = start;
}

/** What comes with a thing is in its place when that begins. */
function sooner(node, t, start) {
  const home = node.homes.find((x) => !x.d && Math.abs(x.t - t) < 1e-6);
  if (home && home.t > start) home.t = start;
  for (const kid of node.members.target(t)) sooner(kid, t, start);
}
