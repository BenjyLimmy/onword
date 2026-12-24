// The verb split of a list.

import { LAST, problem, rig } from '../../part/index.js';
import { nothing, quote } from '../../problems.js';
import { Track } from '../../time/index.js';
import { col, row } from '../layouts/flow.js';
import { inOrder } from '../shared/order.js';
import { DEPTH_PX } from './item.js';
import { centredOffset } from './places.js';

/** Cuts after these positions. The parts are where the list was, then they move apart. `makeList`: the part list. */
export function splitList(whole, makeList, places) {
  const { film } = rig;
  const items = inOrder(whole);
  const cuts = [0, ...places, items.length];
  const isInOrder = cuts.every((place, i) => !i || place > cuts[i - 1]);
  if (!places.length || !isInOrder) {
    problem(
      `${whole.title} has ${items.length} items and is split at ${places.map(quote).join(', ') || 'nothing'}`,
      `give positions from 1 to ${items.length - 1}, the last item that stays together`,
    );
    return nothing;
  }
  const isOnStage = film?.onStage(whole);
  const isMoving = isOnStage && !film.still;
  const at = isOnStage ? Math.max(film.t, whole.readyAt, ...items.map((k) => k.readyAt)) : 0;
  const parts = places.map((from, i) => {
    const part = makePart(whole, makeList, items.slice(from, cuts[i + 2]));
    if (isMoving) startInWhole(part, whole, from, items.length, at);
    return part;
  });
  const first = items.slice(0, places[0]);
  if (isMoving) keepFirst(whole, first, at);
  else whole.setKids(first);
  if (isOnStage) standBeside(whole, parts, at);
  return parts.length > 1 ? parts : parts[0];
}

function makePart(whole, makeList, items) {
  const { across, up, size } = whole.now;
  const part = makeList([], { across, up, size });
  part.tracks.as.first = whole.tracks.as.target();
  part.like = whole;
  part.members.first = items;
  for (const item of items) part.ever.add(item);
  return part;
}

/** The part is there at once, exactly where its items are in the whole list: from place `from` on, of `count`. */
function startInWhole(part, whole, from, count, at) {
  const { film } = rig;
  const items = part.members.first;
  for (const item of items) item.homes.push({ t: at, d: 0, parent: part, slot: new Track(null) });
  const slot = new Track(null);
  const { across } = whole.now;
  slot.at = () => {
    const { one, breadth, lead, per, step } = whole.geometry;
    const place = film.place(whole);
    const [dx, dy] = centredOffset(whole, place.w, place.h, count, at);
    const along = (from % per) * one;
    const line = Math.floor(from / per) * step;
    const long = items.length * one;
    if (across) return [dx + along, dy + line, long, breadth + DEPTH_PX, 1];
    const wide = per < Infinity ? breadth : place.w - lead;
    return [lead + dx + line, dy + along, wide, long + DEPTH_PX, 1];
  };
  part.homes.push({ t: at, d: 0, parent: whole, slot });
  part.shown = at;
}

function keepFirst(whole, items, at) {
  const { film } = rig;
  whole.members.key(at, 0, items);
  whole.members.keys.at(-1).cut = true;
  whole.touched.push(at);
  const earlier = whole.cutIn === film ? whole.cuts.filter((t) => t < at) : [];
  whole.cuts = [...earlier, at];
  whole.cutIn = film;
  film.sound('tick', at);
}

/** The parts stand next to the first one: in the row or column in which that stands, or in a new one. */
function standBeside(whole, parts, at) {
  const { film } = rig;
  const { t } = film;
  const box = whole.home.parent;
  const layout = whole.now.across ? row : col;
  film.t = at;
  if (box?.def === layout.def) {
    const i = box.kids.indexOf(whole);
    box.setKids(box.kids.toSpliced(i + 1, 0, ...parts));
  } else if (!box || box.def.layout) wrapInLayout(whole, parts, layout, at);
  film.t = t;
  for (const list of [whole, ...parts])
    list.ready = Math.max(list.ready, at + (film.still ? 0 : LAST.move));
}

/** Where one list stood stands a row or a column of them from now on. */
function wrapInLayout(first, parts, layout, t) {
  const { film } = rig;
  const box = first.home.parent;
  const group = layout(first, ...parts, { gap: 'near' });
  const had = new Set([first, ...parts, ...first.ever, ...parts.flatMap((part) => part.kids)]);
  if (box) {
    const kids = box.kids.map((kid) => (kid === first ? group : kid));
    box.members.key(t, 0, kids);
    box.ever.add(group);
    box.touched.push(t);
  } else {
    film.root = group;
    group.seen.first = 1;
    const picture = film.pictures.at(-1);
    picture.roots ??= [];
    picture.roots.push({ t, root: group });
  }
  film.steps.push(t);
  film.assignHomes(group, box ?? null, t, had, null);
  if (!film.still) film.occupy(t + LAST.move, 'the move of the parts');
}
