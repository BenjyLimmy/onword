// The part list: things in an order.

import { part } from '../../part/index.js';
import { ADD_OPTIONS, inOrder } from '../shared/order.js';
import { ordered } from '../shared/ordered-verbs.js';
import { roundThing } from '../shared/rings.js';
import { drawList, followList } from './drawing.js';
import { DEPTH_PX, item, toItems } from './item.js';
import { comeOutOfTable, flyIn, itemsPerLine, listVerbs } from './list-verbs.js';
import { blockSize, centredOffset, measurePlaces, roomBelow } from './places.js';
import { splitList } from './split.js';

export const list = part('list', {
  doc: `list([...], { label, as, across, up, columns, index, capacity }): a list; with across an array or a queue, with up a stack that grows upwards.
More items than fit the frame go on in a next line; columns: 6 says how many stand in one line (without across: how many lines).
'...' is a gap; null is a place that waits: list([1, null, 3]). .put(5) stands at the place of its number, or .put('late', { at: 3 }); the places before it wait, to be marked and filled. index: 0 or 1 numbers the places from there; capacity: 6 draws the empty places too.
.push(x, { as }) .insert(i, x, { as }) add; x: a word, an item of another list (it moves), pieces of a table (copies fly out). .pop() .shift() take out and return it, so b.push(a.shift()) moves it.
.to([...], { as }) and .sort(): what stays glides to its new place, what is new has the colour as. .swap(i, j). .walk(i, j, (n) => ...): the mark goes along until the next cue.
.split(2) cuts after item 2 and returns the rest as a new list next to it; .split(3, 6) returns both. .keep([2, 4]): only these stay, the others leave, and the rest closes up in the middle; .at(5).out() only makes one pale. .at(2), .at('job'), .at(-1), .at([2, 4]) from 2 to 4.`,
  example: `const queue = list(['job 1', 'job 2', 'job 3'], { across: true, label: 'queue', capacity: 5 });
const done = list([], { label: 'done' }), both = col(queue);
show(both);
say\`A new job joins \${() => queue.push('job 4')}at the end.\`;
say\`The worker takes \${() => { both.add(done); done.push(queue.shift()); }}the first one, and \${() => queue.at(1).as('next')}the next moves up.\`;
say\`It looks at \${() => queue.walk()}every job that waits.\`;`,
  colours: { next: 'yellow' },
  args: ['items'],
  framed: true,
  look: 'rimmed',
  options: { ...ADD_OPTIONS, put: ['at', 'as', 'from', 'copy'] },
  inner: ['setKids', 'come', 'fillHole'],
  ownGhost: true,
  props: {
    across: ['fixed', false],
    up: ['fixed', false],
    columns: 'fixed',
    index: 'fixed',
    capacity: ['fixed', 0],
    size: ['fixed', 's'],
  },
  make({ items = [] }) {
    this.setKids(toItems(this, items));
  },
  get: {
    ring() {
      return roundThing(this);
    },
  },
  size(pen, s) {
    const { one, breadth, lead, step } = measurePlaces(this, pen, s.kids);
    const { long, lines } = blockSize(this.geometry, Math.max(s.capacity, s.kids.length, 1));
    const more = (lines - 1) * step;
    return s.across
      ? { w: long * one, h: breadth + more + DEPTH_PX + roomBelow(this) }
      : { w: breadth + lead + more, h: long * one + DEPTH_PX };
  },
  arrange(_pen, s) {
    const t = s.t || 0;
    const since = this.members.keys.findLast((k) => k.t <= t + 1e-6)?.t ?? -Infinity;
    const places = Math.max(s.capacity, s.kids.length, 1);
    const offset = centredOffset(this, s.w, s.h, places, since);
    return s.kids.map((kid, i) => {
      const aside = kid.node.tracks.aside?.target(t) ?? 0;
      const place = placeOf(this.geometry, s, i, offset, aside);
      return kid.node.def === item.def ? place : centredIn(place, kid);
    });
  },
  live(pen, s) {
    followList(this, pen, s);
  },
  /** What can be seen of it: it may keep room for items to come. */
  body(_pen, s) {
    const { breadth } = this.geometry;
    const [{ x, y, w, h }] = s.strips;
    return s.across
      ? [x, y, s.long, breadth + s.thick + DEPTH_PX]
      : [x, y + h - DEPTH_PX - s.long, w + s.thick, s.long + DEPTH_PX];
  },
  draw(pen, s) {
    drawList(this, pen, s);
  },
  wrap(x) {
    return toItems(this, x);
  },
  same: [(k, v) => k.text === String(v)],
  becomes(k, v) {
    k.hole = false;
    if (k.text !== String(v)) k.to(v);
  },
  key: (k) => k.tracks.text?.target() ?? k.text,
  perLine: itemsPerLine,
  find(key) {
    const items = inOrder(this);
    if (Array.isArray(key)) {
      const [a, b] = key;
      return a >= 1 && b <= items.length && a <= b ? items.slice(a - 1, b) : null;
    }
    const byPlace = typeof key === 'number' ? items[key - 1] : undefined;
    return byPlace ?? items.find((k) => k.text === String(key));
  },
  keys() {
    return inOrder(this).map((k, i) => k.text || i + 1);
  },
  fly(kids, t) {
    flyIn(this, kids, t);
  },
  entered(t) {
    comeOutOfTable(this, t);
  },
  verbs: {
    ...ordered,
    ...listVerbs,
    split(...places) {
      return splitList(this, list, places);
    },
  },
});

/** The place of item i. One that is put aside stands out of its line. */
function placeOf({ one, breadth, lead, per, step }, s, i, [dx, dy], aside) {
  const along = (i % per) * one;
  const line = Math.floor(i / per) * step;
  if (s.across) return { x: dx + along, y: dy + line - aside * breadth * 0.24, w: one, h: breadth };
  return {
    x: lead + dx + line + aside * 64,
    y: dy + (s.up ? s.h - DEPTH_PX - along - one : along),
    w: per < Infinity ? breadth : s.w - lead,
    h: one,
  };
}

/** Another part than an item stands in the middle of its place, no larger than that lets it be. */
function centredIn(place, kid) {
  const k = Math.min(1, (place.w - 20) / kid.w, (place.h - 16) / kid.h);
  const w = kid.w * k;
  const h = kid.h * k;
  return { x: place.x + (place.w - w) / 2, y: place.y + (place.h - h) / 2, w, h, k };
}
