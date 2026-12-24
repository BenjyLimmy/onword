// What a message comes upon in a frame, and what of it could hide the message.

import { clamp, rig } from '../../part/index.js';
import { clock } from '../../time/index.js';

/** How far a message may stand out past what hides it. */
const SLACK_PX = 5;

const isFoldedNow = (node) => node.tracks.folded?.target(clock.t) > 0.5;

/** A frame that is open: what goes to it goes on to a thing in it. */
export const isOpenFrame = (node) => !!node.def.layout && !isFoldedNow(node);

/** The things in a frame, and in the frames in it, that are seen now. */
export function thingsIn(node) {
  if (isOpenFrame(node)) return node.members.target(clock.t).flatMap(thingsIn);
  return node.def.rect || rig.film.presence(node) < 0.4 ? [] : [node];
}

/** It has a face behind which something can go. */
export const hasFace = (node) =>
  !!node.def.framed && node.def.name !== 'cells' && node.tracks.state.target(clock.t) !== 'ghost';

/** The extent of a box in the direction of a message, and across it: [from, length]. */
export const extentAlong = (r, { flat }) => (flat ? [r.x, r.w] : [r.y, r.h]);
export const extentAcross = (r, { flat }) => (flat ? [r.y, r.h] : [r.x, r.w]);

/** The side of a box that a message meets. */
export function sideMet(r, heading) {
  const [from, long] = extentAlong(r, heading);
  return heading.sign > 0 ? from : from + long;
}

/**
 * What a message comes upon first in a layout: [the thing, its box].
 * `front`: `flat` when it goes to the side, `sign` 1 to the right or down, `level` its middle and `size` its extent across its way.
 */
export function firstMet(node, up, front) {
  const { sign, level, size } = front;
  let first = null;
  for (const thing of thingsIn(node)) {
    const r = up.of(thing);
    const [from, long] = extentAcross(r, front);
    if (!(from < level + size / 2 && from + long > level - size / 2)) continue;
    if (!first || (sideMet(first[1], front) - sideMet(r, front)) * sign > 0) first = [thing, r];
  }
  return first;
}

/** The box of the thing that a message meets first, if that has a face as large as the message. */
export function hidingBox(node, up, front) {
  const [thing, r] = firstMet(node, up, front) ?? [];
  if (!thing || !hasFace(thing)) return null;
  const [from, long] = extentAcross(r, front);
  const { level, size } = front;
  const isCovered =
    from <= level - size / 2 + SLACK_PX && from + long >= level + size / 2 - SLACK_PX;
  return isCovered ? r : null;
}

/** The level nearest to `level` at which something in this frame hides a message, not further off than `most`; or the level itself. */
export function levelPlaceIn(node, up, front, most) {
  const { level, size } = front;
  if (hidingBox(node, up, front)) return level;
  const levels = thingsIn(node)
    .filter(hasFace)
    .map((thing) => extentAcross(up.of(thing), front))
    .filter(([, long]) => long >= size)
    .map(([from, long]) => clamp(level, from + size / 2, from + long - size / 2))
    .filter((v) => Math.abs(v - level) <= most && hidingBox(node, up, { ...front, level: v }));
  const [first, ...others] = levels;
  if (first === undefined) return level;
  return others.reduce((a, b) => (Math.abs(b - level) < Math.abs(a - level) ? b : a), first);
}
