// What goes over a board comes out from under what it leaves and goes behind what it only passes. So these are drawn over it, with all that lies on them.

import { clamp } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { CONTENT_PX, contentWidth } from '../shared/content.js';
import { lengthOf, pointAt } from '../shared/way-geometry.js';
import { layerOf } from './scenes.js';

/** So often on its way it is looked where the words are. */
const LOOK_PX = 8;
/** Two things that only touch do not cover each other. */
const TOUCH_PX = 2;
/** So much of their way words take to come, and to go. */
const COMING = 0.16;

export const areTogether = (a, b) =>
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > TOUCH_PX &&
  Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > TOUCH_PX;

const boxOfCard = ({ x, y, w }, g) => {
  const h = CONTENT_PX.h * g;
  return { x: x - w / 2, y: y - h / 2, w, h };
};

/** Everything in a scene that has a place: [name, kind, box]. */
export const thingsIn = ({ kinds, boxes, cards, g }) => [
  ...[...boxes].map(([key, box]) => [key, kinds.get(key), box]),
  ...[...cards].map(([key, card]) => [key, 'card', boxOfCard(card, g)]),
];

/**
 * Says of each { scene, key, text, names, goes } what is drawn over what goes there: `lifted`, the names that it
 * goes behind and what lies on these. Between two that stand closer to each other than its words are
 * wide it would be cut on both sides: over them it goes in full view, and `isOver`.
 */
export function liftWhatIsPassed(pen, passings, { scenes }) {
  for (const passing of passings) {
    const now = scenes[passing.scene];
    const before = scenes[passing.scene - 1] ?? now;
    const things = [...thingsIn(before), ...thingsIn(now)];
    const boxOf = (name) => now.boxes.get(name) ?? before.boxes.get(name);
    const near = tooNear(pen, passing, now, boxOf);
    const passed = things.filter(([key]) => passing.names.has(key) && !near.has(key));
    const liesOn = ([key, kind, box]) =>
      !passing.goes.has(key) &&
      passed.some(([, under, other]) => layerOf(kind) > layerOf(under) && areTogether(box, other));
    passing.isOver = near.size > 0;
    passing.lifted = new Set([...passed, ...things.filter(liesOn)].map(([key]) => key));
  }
}

/** The names between which these words have no room: they lie on two of them at once. */
function tooNear(pen, { key, text, names }, { paths, g }, boxOf) {
  const near = new Set();
  const points = paths.get(key);
  if (!points) return near;
  const list = [...names].map((name) => [name, boxOf(name)]).filter(([, box]) => box);
  const w = contentWidth(pen, text) * g;
  const all = lengthOf(points);
  for (let at = 0; at <= all; at += LOOK_PX) {
    const [x, y] = pointAt(points, at);
    const own = boxOfCard({ x, y, w }, g);
    const under = list.filter(([, box]) => areTogether(own, box));
    if (under.length > 1) for (const [name] of under) near.add(name);
  }
  return near;
}

/** How much is there of words that pass in full view, `u` of their way: they come and go on what they leave and reach. */
export const inFullView = ({ passing }, u) =>
  passing?.isOver ? clamp(Math.min(u, 1 - u) / COMING) : 1;

/** Whether this thing is drawn over what goes just now. */
export const isLifted = ({ passings }, { key }) =>
  passings.some(
    ({ from, until, lifted }) => clock.t >= from && clock.t < until && lifted?.has(key),
  );
