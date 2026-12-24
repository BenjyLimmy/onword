// Where a message comes to a thing, and where in it: behind its side, on it, or at a piece inside a frame.

import { clamp, holderAt, rig, standsIn } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { doorHalf } from './failed-message.js';
import { titleBox } from './frame-titles.js';
import { outerFramedPart } from './homes.js';
import {
  extentAcross,
  extentAlong,
  firstMet,
  hasFace,
  hidingBox,
  isOpenFrame,
  sideMet,
  thingsIn,
} from './things-in-frame.js';
import { grown, lengthOf, middle, pointAt } from './way-geometry.js';
import { boxesPassed, overlapArea } from './way-words.js';

/** Things without a face that could hide what goes into them. */
const FACELESS = new Set(['text', 'number', 'formula', 'icon', 'custom', 'brace']);
/** From the side of a thing to the front of its door. */
const DOOR_PX = 6;
/** So far a door may stand out at a corner. */
const DOOR_PAST_CORNER_PX = 8;
/** From the corner of a thing to where a message goes in. */
const OFF_CORNER_PX = 26;
/** So far beyond its side a message goes on over a thing that cannot hide it. */
const OVER_PX = 34;

/** `flat`: it goes to the side; `sign`: 1 to the right or down. */
function headingOf([dx, dy]) {
  const flat = Math.abs(dx) >= Math.abs(dy);
  return { flat, sign: Math.sign(flat ? dx : dy) || 1 };
}

/** A point `along` the way of the message and `across` it. */
const pointOf = ({ flat }, along, across) => (flat ? [along, across] : [across, along]);

/**
 * The way inside a frame from the line to the piece in it that changes next: `cut` px before the tip it leaves the line and goes on to the front of that piece, and from there in behind it.
 * Nothing when the line leads there anyway, or when something stands between.
 */
export function pathToAim(m, node, up, way, turned, dir, w, h) {
  const { aim } = m;
  if (!aim || !isOpenFrame(node) || rig.film.presence(aim) < 0.4) return null;
  const heading = headingOf(dir);
  const { sign } = heading;
  const [half, size] = heading.flat ? [w / 2, h] : [h / 2, w];
  const r = up.of(aim);
  const all = lengthOf(way);
  const [tip, tipLevel] = pointOf(heading, ...(turned ? way[0] : way.at(-1)));
  if (firstMet(node, up, { ...heading, level: tipLevel, size })?.[0] === aim) return null;

  const [from, long] = extentAcross(r, heading);
  const hides = hasFace(aim) && long >= size;
  const px = sideMet(r, heading);
  const level = hides ? clamp(tipLevel, from + size / 2, from + long - size / 2) : from + long / 2;
  const front = px - sign * (half + (hides ? 0 : 10));
  const cut = Math.max(0, (tip - front) * sign) + Math.abs(tipLevel - level) * 0.6;
  if (cut > all * 0.6) return null;
  const leaves = pointAt(way, turned ? cut : all - cut).slice(0, 2);
  const frontPoint = pointOf(heading, front, level);
  if (isInTheWay(node, up, aim, [leaves, frontPoint], { x: 0, y: 0, w, h })) return null;

  const path = [leaves, frontPoint];
  const deep = hides ? half : Math.min(half, extentAlong(r, heading)[1] / 2);
  return {
    front: frontPoint,
    path,
    cut,
    long: lengthOf(path),
    at: pointOf(heading, px + sign * deep, level),
    edge: hides ? { ...heading, px, r } : null,
  };
}

/** Whether a message on this path inside a frame would pass over its title or another thing in it. */
function isInTheWay(node, up, aim, path, box) {
  const others = thingsIn(node)
    .filter((thing) => thing !== aim && !standsIn(thing, aim))
    .map(up.of);
  if (node.framed) others.push(titleBox(rig.film.pen(), node, up.of(node)));
  return boxesPassed(path, box).some((b) =>
    others.some((other) => overlapArea(grown(b, -4), other) > 0),
  );
}

/**
 * How a message comes to `node` from the tip of its way, `dir` pointing in: with its `front` at the side of the thing,
 * `long` px behind the tip, and from there on to the place `at` inside it. `edge`: the side behind which it goes; without one it goes over the thing.
 * On a piece (a cell, a row of a list) it lands on the very piece. In a frame it goes on to the thing that stands there, if that is as large as the message.
 * `outside`: it stays before the thing; `clear`: it stays before a piece.
 */
export function landingPlace(m, node, up, [x, y], dir, w, h, outside, clear) {
  const heading = headingOf(dir);
  const { flat, sign } = heading;
  const [half, size] = flat ? [w / 2, h] : [h / 2, w];
  const [tip, level] = pointOf(heading, x, y);
  const place = (px, at, edge = null) => {
    const long = (px - tip) * sign - half;
    return { front: pointOf(heading, tip + sign * long, level), long, at, edge };
  };
  const touching = () => {
    const { front, long } = place(tip);
    return { front, long, at: front, edge: null, stays: true };
  };
  const behind = (r) => {
    const px = sideMet(r, heading);
    const [from, long] = extentAcross(r, heading);
    const corner = Math.min(OFF_CORNER_PX, long / 2);
    const inside = clamp(level, from + corner, from + long - corner);
    return place(px, pointOf(heading, px + sign * (half + 1), inside), { ...heading, px, r });
  };
  const over = (r) => {
    const [, long] = extentAlong(r, heading);
    const px = sideMet(r, heading);
    const deep = Math.min(long / 2, half + OVER_PX);
    const [, across] = pointOf(heading, ...middle(r));
    return place(px, pointOf(heading, px + sign * deep, long / 2 > deep ? level : across));
  };

  const [, frame, folded] = rig.film.behind(node);
  if (frame && folded > 0.5) return outside ? touching() : behind(up.outline(frame));
  const own = up.of(node);
  if (isPiece(node)) {
    if (clear || (m.handed && outside)) return touching();
    // on an empty cell it is put down; words it does not cover
    const holder = outerFramedPart(node);
    const isPutDown = m.load || !hasWords(node) || holder === node;
    return isPutDown ? over(own) : behind(up.outline(holder));
  }
  if (outside) return touching();
  if (node.def.layout) {
    const hiding = hidingBox(node, up, { ...heading, level, size });
    return hiding || node.framed ? behind(hiding ?? own) : over(own);
  }
  return FACELESS.has(node.def.name) ? over(own) : behind(up.outline(node));
}

/** The place at the side of `node` where a message is stopped that is refused, and in `door` where that side is. */
export function placeAtDoor(node, up, [x, y], dir, w, h) {
  const heading = headingOf(dir);
  const { flat, sign } = heading;
  const [tip, level] = pointOf(heading, x, y);
  const [, frame, folded] = rig.film.behind(node);
  const r = up.outline(folded > 0.5 ? frame : outerFramedPart(node));
  const side = sideMet(r, heading);
  const end = side - sign * ((flat ? w : h) / 2 + DOOR_PX);
  const half = doorHalf(flat ? h : w);
  const [from, long] = extentAcross(r, heading);
  const room = Math.max(0, long / 2 + DOOR_PAST_CORNER_PX - half);
  const middleOfDoor = clamp(level, from + long / 2 - room, from + long / 2 + room);
  const [doorX, doorY] = pointOf(heading, side, middleOfDoor);
  const at = pointOf(heading, end, level);
  return {
    front: at,
    at,
    edge: null,
    long: (end - tip) * sign,
    door: { flat, half, x: doorX, y: doorY },
  };
}

/** A cell, a row of a list: it stands in a part, not in a layout, nor at a place of a drawing. */
function isPiece(node) {
  const parent = holderAt(node);
  if (!parent || parent.def.layout || parent.def.overlay || parent.def.isSeat) return false;
  return parent.def.name !== 'graph';
}

const hasWords = (node) =>
  (node.text && node.text !== '...') ||
  node.members.target(clock.t).some(hasWords) ||
  !!node.nodes?.some(hasWords);
