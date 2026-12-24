// What a line must not cross.

import { CAPTION, captionSide } from '../../layout/index.js';
import { chainOf, holderAt } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { titleBox } from '../shared/frame-titles.js';
import { outerFramedPart } from '../shared/homes.js';
import { isOpenFrame } from '../shared/things-in-frame.js';

const kidsNow = (node) => node.members.target(clock.t);
const isThere = (film, node) => film.presence(node) > 0.5;

/** The boxes at this moment, each made once: `of(node)`, a thing or, of a layout, its border { frame: true }, its title and the things in it; `titleOf(node)`. */
export function boxesNow(film, at) {
  const made = new Map();
  const once = (key, make) => {
    if (!made.has(key)) made.set(key, make());
    return made.get(key);
  };
  const titleOf = (node) => {
    if (!node.framed || !isOpenFrame(node)) return [];
    const make = () => ({
      ...titleBox(film.pen(), node, at.of(node)),
      node,
      title: node.now.label,
    });
    return [once(`title ${node.id}`, make)];
  };
  const of = (node) => {
    if (!isOpenFrame(node)) {
      if (node.def.scene || node.def.empty?.call(node)) return [];
      return [once(node, () => ({ ...at.outline(node), node }))];
    }
    const border = node.framed ? [once(node, () => ({ ...at.of(node), node, frame: true }))] : [];
    const things = kidsNow(node).filter((kid) => isThere(film, kid));
    return [...border, ...titleOf(node), ...things.flatMap((kid) => of(kid))];
  };
  return { of, titleOf };
}

/** What a line must not cross, seen by this link: not what its ends stand in, but what is beside them there, and every title. The frames of others, { frame: true }, are only better gone round. */
export function obstaclesFor(film, link, boxes) {
  const holders = new Set(link.ends.flatMap((end) => chainOf(end, holderAt)));
  const outerParts = link.ends.map(outerFramedPart);

  const collect = (node) => {
    if (film.presence(node) < 0.5) return [];
    if (!holders.has(node)) return node.def.rect ? thingsAtPlace(node) : boxes.of(node);
    const title = node.def.layout ? boxes.titleOf(node) : [];
    if (outerParts.includes(node)) return title;
    return [...title, ...captionOf(film, node, boxes), ...kidsNow(node).flatMap((k) => collect(k))];
  };
  /** A place on a ruler: what stands there. */
  const thingsAtPlace = (node) =>
    node.def.carrier
      ? []
      : kidsNow(node)
          .filter((kid) => !kid.def.rect && isThere(film, kid))
          .flatMap((kid) => boxes.of(kid));

  const root = film.roots.findLast(
    (node) =>
      node.homes.findLast((h) => h.t <= clock.t && h.parent === null) && isThere(film, node),
  );
  return collect(root ?? link.ends[0]);
}

/** The words over a part that is no layout. */
function captionOf(film, node, boxes) {
  const { label } = node.now;
  if (node.def.layout || node.def.ownLabel || !label) return [];
  const [box] = boxes.of(node);
  if (!box) return [];
  const w = film.pen().measure(label, { size: 's', weight: 500 });
  const y = captionSide(node) === 'top' ? box.y : box.y + box.h - CAPTION.high;
  return [{ node, title: label, x: box.x + box.w / 2 - w / 2, y, w, h: CAPTION.high }];
}

/** The innermost frame in which both stand. */
export function commonFrame(a, b) {
  const holders = new Set(chainOf(holderAt(a), holderAt));
  const round = chainOf(holderAt(b), holderAt);
  return round.find((up) => holders.has(up) && up.def.layout && up.framed) ?? null;
}

/** An order that comes from where the lines are, not from which was made first: short ones first, they have the least choice. */
export function byLengthAndPlace(p, q) {
  const byLength = roundedLength(p) - roundedLength(q);
  if (byLength) return byLength;
  const placeOf = ({ a, b, lane }) => [a.r.y, a.r.x, b.r.y, b.r.x, lane];
  const [u, v] = [placeOf(p), placeOf(q)];
  const i = u.findIndex((n, j) => n !== v[j]);
  return i < 0 ? 0 : u[i] - v[i];
}

const roundedLength = ({ a: { r: a }, b: { r: b } }) =>
  Math.round(Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2));
