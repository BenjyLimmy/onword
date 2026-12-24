// The choreography of kids in an order: who leaves goes first, who passes others is picked up and
// goes over them, the rest slides.
import { clamp, LAST, Node, rig } from '../../part/index.js';
import { inOrder, isInOrder, liftOver, mustPass } from './order.js';

/** In a sort one is on its way before the next one starts. */
const NEXT_S = [0.16, 0.3];
/** One that leaves is on its way before the others close up. */
const VACATE_S = 0.2;

const setKids = (node, kids, options) => Node.prototype.setKids.call(node, kids, options);

/** Outside the picture, or before the first word, the new order is simply there. */
function changeAtOnce(node, next, options) {
  const { keys } = node.members;
  const count = keys.length;
  setKids(node, next, options);
  if (keys.length > count) keys.at(-1).cut = true;
}

/** Whether what leaves stood at the front, or at the back. */
function whereItLeft(was, gone, stay) {
  if (!stay.length) return { front: false, back: false };
  const first = was.length - gone.length;
  return {
    front: gone.every((k, i) => was[i] === k),
    back: gone.every((k, i) => was[first + i] === k),
  };
}

/** What has come out of the picture so lately, or is still in it, that it travels here. */
function isOnItsWay(k, at) {
  const { film } = rig;
  const hasJustLeft = () => k.left && Math.abs(k.left.t - at) < 0.6;
  return film.onStage(k) || film.justDelivered(k, at) || hasJustLeft();
}

/** What leaves at an end glides out there. Unless that is the back, others close up: then it is gone soon. */
function sendOut(node, gone, { front, back }, at) {
  const direction = (front ? -1 : 1) * (node.tracks.up?.target() ? -1 : 1);
  for (const k of gone) {
    if (front || back) k.tracks.slide?.key(at, LAST.move, direction * gone.length);
    if (!back && k.seen.target() === 0) Object.assign(k.seen.keys.at(-1), { t: at, d: 0.3 });
  }
}

/** Who goes to another line of a list passes others as well. */
function changesLine(node, was, now) {
  const perLine = node.def.perLine?.call(node) ?? Infinity;
  const lineIn = (list, k) => Math.floor(list.indexOf(k) / perLine) || 0;
  return (k) => lineIn(was, k) !== lineIn(now, k);
}

/** A card all the way, however long that takes. */
function liftOnItsWay(k, begin) {
  const home = k.homes.at(-1);
  liftOver(k, begin, home?.t >= begin - 1e-6 && home.d ? home.d : LAST.move);
}

/** The kids of an ordered part are these from now on. */
export function changeOrder(node, next, options) {
  const { film } = rig;
  if (!film || film.still || !film.onStage(node)) {
    changeAtOnce(node, next, options);
    return node;
  }
  const was = inOrder(node);
  const now = next.filter(isInOrder);
  const at = Math.max(film.t, node.readyAt);
  const gone = was.filter((k) => !now.includes(k));
  const stay = now.filter((k) => was.includes(k));
  const came = now.filter((k) => !was.includes(k));
  const travel = came.filter((k) => isOnItsWay(k, at));
  for (const k of travel) leaveOtherOrder(k);
  const past = mustPass(
    was.filter((k) => stay.includes(k)),
    stay,
  );
  if (past.length > 1 && !gone.length && !came.length) {
    const others = next.filter((k) => !isInOrder(k));
    return sortStepByStep(node, { others, was, now, past, at });
  }
  const ends = whereItLeft(was, gone, stay);
  const closesUp = gone.length > 0 && stay.length > 0 && !ends.back;
  const begin = closesUp ? at + VACATE_S : at;
  for (const k of came) k.tracks.slide?.key(begin, 0, 0);
  const { t } = film;
  film.t = begin;
  setKids(node, next, options);
  film.t = t;
  if (stay.length) sendOut(node, gone, ends, at);
  if (closesUp) node.ready = Math.max(node.ready, begin);
  const passing = [...past, ...travel, ...stay.filter(changesLine(node, was, now))];
  for (const k of new Set(passing)) liftOnItsWay(k, begin);
  if (past.length) {
    film.note(node, begin, LAST.move, 'arrange');
    film.sound('tick', begin);
  }
  return node;
}

/** Then the other list closes up in its own way. */
function leaveOtherOrder(k) {
  const parent = k.home?.parent;
  if (parent?.def.same && parent.kids.includes(k)) parent.unkid(k);
}

/** The order after `k` has gone to its place behind the one it stands behind in `now`. */
function withInPlace(order, k, now) {
  const rest = order.filter((x) => x !== k);
  rest.splice(rest.indexOf(now[now.indexOf(k) - 1]) + 1, 0, k);
  return rest;
}

/** The orders on the way: [who moves, the order after it]. */
function stepsToOrder(was, now, past) {
  const steps = [];
  let order = was;
  const move = (k) => {
    order = withInPlace(order, k, now);
    steps.push([k, order]);
  };
  // place by place: the sorted part grows
  now.forEach((k, i) => {
    if (order[i] !== k) move(k);
  });
  if (steps.length <= past.length * 1.5) return steps;
  // only a few stand wrong
  order = was;
  steps.length = 0;
  past.forEach(move);
  return steps;
}

/** Another order of the same things: each one that has to pass others goes to its place, the first place first. */
function sortStepByStep(node, { others, was, now, past, at }) {
  const { film } = rig;
  const { t } = film;
  const steps = stepsToOrder(was, now, past);
  const n = Math.max(1, steps.length - 1);
  const [least, most] = NEXT_S;
  const step = clamp((film.long(at) - LAST.move) / n, Math.min(least, 1.6 / n), most);
  const all = step * (steps.length - 1) + LAST.move;
  steps.forEach(([k, order], i) => {
    film.t = at + step * i;
    setKids(node, [...others, ...order]);
    liftOver(k, film.t, LAST.move);
    film.sound('tick', film.t);
  });
  film.t = t;
  film.note(node, at, all, 'arrange');
  node.ready = Math.max(node.ready, at + all);
  return node;
}
