// A new picture in words: what is in it, what stayed, and what it no longer has.
import { bare } from '../problems.js';

/** Names, the same ones as a number, at most three. */
function counted(names) {
  const counts = new Map();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  const list = [...counts].map(([name, n]) => (n > 1 ? `${n} × ${name}` : name));
  return list.length > 3 ? [...list.slice(0, 3), `${list.length - 3} more`] : list;
}

/** A row or a column is only an order, unless it has a frame: then it is a thing. */
const isThing = (node, t) => !node.def.layout || node.framedAt(t);

function partsIn(film, { root }, t) {
  const names = [];
  const walk = (node) => {
    if (!isThing(node, t)) node.members.target(t).forEach(walk);
    else if (!film.at(t + 0.6, () => node.def.empty?.call(node))) names.push(bare(node, film, t));
  };
  walk(root);
  return counted(names);
}

/** What the picture no longer has: whole things, not their pieces. */
function goneFrom(film, left, t) {
  const before = t - 0.01;
  const parentBefore = (node) => node.homes.findLast((home) => home.t < before)?.parent;
  const isWhole = (node) => {
    if (!isThing(node, before)) return false;
    for (let up = parentBefore(node); up; up = parentBefore(up)) {
      if (left.includes(up) && isThing(up, before)) return false;
    }
    return true;
  };
  const things = left.filter(
    (node) => isWhole(node) && !film.at(before, () => node.def.empty?.call(node)),
  );
  return counted(things.map((node) => bare(node, film, before)));
}

export function newPicture(film, t) {
  const picture = film.pictures.findLast((p) => p.t <= t + 0.01);
  const { stays = [], left = [] } = picture;
  const gone = goneFrom(film, left, t);
  const also = [];
  if (stays.length) also.push(`still there: ${stays.map((x) => bare(x, film, t)).join(', ')}`);
  if (gone.length) also.push(`gone: ${gone.join(', ')}`);
  const parts = partsIn(film, picture, t).join(', ');
  return also.length ? `${parts} (${also.join('; ')})` : parts;
}
