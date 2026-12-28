// What goes over a board begins at the edge of what it leaves and goes behind what it only passes. So these are drawn over it, with all that lies on them, and it fades before they would cut it.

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
/** So long before the edge of what they go behind words begin to fade: half a word is never seen. */
const FADE_PX = 60;
/** So far words go between two things that cover them, or they go over these: less is too short to be read. */
const FREE_PX = 200;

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
 * goes behind and what lies on these. Between two that stand too close for its words nobody could read
 * them: over these it goes in full view, and `isOver`.
 */
export function liftWhatIsPassed(pen, passings, { scenes }) {
  for (const passing of passings) {
    const now = scenes[passing.scene];
    const before = scenes[passing.scene - 1] ?? now;
    const things = [...thingsIn(before), ...thingsIn(now)];
    const boxOf = (name) => now.boxes.get(name) ?? before.boxes.get(name);
    const points = now.paths.get(passing.key);
    const { covers, near } = points
      ? coversOf(pen, passing, now, boxOf)
      : { covers: [], near: new Set() };
    const passed = things.filter(([key]) => passing.names.has(key) && !near.has(key));
    const liesOn = ([key, kind, box]) =>
      !passing.goes.has(key) &&
      passed.some(([, under, other]) => layerOf(kind) > layerOf(under) && areTogether(box, other));
    passing.isOver = near.size > 0;
    const under = covers.filter(({ name }) => !near.has(name));
    if (points) Object.assign(passing, seenWay(passing, lengthOf(points), under));
    passing.lifted = new Set([...passed, ...things.filter(liesOn)].map(([key]) => key));
  }
}

/**
 * Where on its way the things that it leaves, passes and reaches cover it, in px of the way:
 * [{ name, from, to }], in their order; and `near`, the names between which its words have no room:
 * they lie on two of them at once, or are not seen for long enough before the next one covers them.
 */
function coversOf(pen, passing, { paths, g }, boxOf) {
  const { key, text, least, names, leaves, reaches, home } = passing;
  const points = paths.get(key);
  const w = contentWidth(pen, text, least) * g;
  const steps = Math.ceil(lengthOf(points) / LOOK_PX) + 1;
  const own = Array.from({ length: steps }, (_, i) => {
    const [x, y] = pointAt(points, i * LOOK_PX);
    return boxOfCard({ x, y, w }, g);
  });
  const covers = [...names].flatMap((name) => {
    const box = boxOf(name);
    const [from, to] = box
      ? [
          own.findIndex((at) => areTogether(at, box)),
          own.findLastIndex((at) => areTogether(at, box)),
        ]
      : [-1, -1];
    return from < 0 ? [] : [{ name, from: (from - 1) * LOOK_PX, to: (to + 1) * LOOK_PX }];
  });
  covers.sort((one, other) => one.from - other.from);
  const near = new Set();
  for (const [i, next] of covers.entries()) {
    const last = covers[i - 1];
    if (!last) continue;
    const free = next.from - last.to;
    const middle = [last, next].filter(({ name }) => name !== leaves && name !== reaches);
    if (free < LOOK_PX * 2) for (const { name } of [last, next]) near.add(name);
    else if (free < FREE_PX) for (const { name } of middle) near.add(name);
  }
  // a card that is in its new home before it is out of the old one
  const old = covers.find(({ name, from }) => name === leaves && from < 0);
  const first = old && own[old.to / LOOK_PX];
  if (first && boxOf(home) && areTogether(first, boxOf(home))) near.add(leaves);
  return { covers, near };
}

/**
 * Which part of its way something is seen on, in px of it: `leg`, from where to where. What comes out of a
 * thing begins at its edge, and words that are gone when they are there end at the edge of what they reach.
 * `behind`: from where to where something that it passes covers it.
 */
function seenWay({ leaves, reaches }, long, covers) {
  const leg = [0, long];
  const behind = [];
  for (const { name, from, to } of covers)
    if (name === leaves && from < 0) leg[0] = to;
    else if (name === reaches && to > long) leg[1] = from;
    else behind.push([from, to]);
  return { long, leg, behind };
}

/** Where on its way, in px, something is after a share of its time. */
export const placeOnWay = ({ leg: [from, to] }, u) => from + (to - from) * u;

/** How much longer the whole way is than what is seen of it: on that it goes so much slower, and its words are read in the time that the way takes. */
export const slower = ({ long, leg } = {}) => (leg ? long / (leg[1] - leg[0]) : 1);

/** How much is seen of what goes, after this share of its time: it comes and goes at the edges at which it begins and ends, and is away behind what covers it. */
export function shareSeen({ isOver, leaves, reaches, long, leg, behind }, u) {
  if (!leg) return 1;
  const comes = leg[0] > 0 || (isOver && leaves !== null) ? u : 1;
  const goes = leg[1] < long || (isOver && reaches !== null) ? 1 - u : 1;
  const at = placeOnWay({ leg }, u);
  const off = behind.map(([a, b]) => Math.max(a - at, at - b, 0));
  return clamp(Math.min(comes / COMING, goes / COMING, ...off.map((px) => px / FADE_PX)));
}

/** Whether this thing is drawn over what goes just now. */
export const isLifted = ({ passings }, { key }) =>
  passings.some(
    ({ from, until, lifted }) => clock.t >= from && clock.t < until && lifted?.has(key),
  );
