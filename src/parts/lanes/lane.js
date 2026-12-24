// The part lane: one thing, its name or a part at the left and its bars beside it.

import { clamp, Node, part, rig } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { bar, WORD_STYLE } from './bar.js';

const HEIGHTS_PX = { s: 72, m: 92, l: 116, xl: 140 };
const WIDTHS_PX = { s: 1000, m: 1500, l: 1720, xl: 1720 };
/** Free at the right end of every row. */
export const END_PX = 8;

export const widthOf = (size) => WIDTHS_PX[size] ?? WIDTHS_PX.m;

const isBar = (kid) => kid.def === bar.def;
const lanesOf = (lane) => lane.homeAt(clock.t)?.parent ?? lane.home?.parent;

const lane = part('lane', {
  args: ['name'],
  main: 'name',
  holds: true,
  ownLabel: true,
  sizes: false,
  hidden: ['label'],
  props: { name: ['text', ''] },
  size(_pen, s) {
    const size = lanesOf(this)?.now.size;
    const things = s.kids.map((kid) => (kid.h ?? 0) + 4);
    return { w: widthOf(size), h: Math.max(HEIGHTS_PX[size] ?? HEIGHTS_PX.m, ...things) };
  },
  arrange(_pen, s) {
    return s.kids.map((kid) => (isBar(kid) ? null : { x: 0, y: (s.h - kid.h) / 2 }));
  },
  live(pen, s) {
    const whole = lanesOf(this);
    const { from, to, now } = whole.read();
    const left = widestHead(whole, pen);
    const wide = s.w - left - END_PX;
    s.now = now ?? Infinity;
    s.hueOf = (name) => rig.film?.colours[name] ?? 'red';
    s.x = (v) => left + clamp((v - from) / (to - from)) * wide;
  },
  draw(pen, s) {
    const left = widestHead(lanesOf(this), pen);
    const y = s.h / 2;
    pen.line(left, y, s.w - END_PX, y, { stroke: 'line', width: 'thin' });
    if (this.thing) return;
    pen.text(s.name, 0, y + 2, { ...WORD_STYLE, fill: s.hue ? s.ink : 'ink', align: 'left' });
  },
  get: {
    text() {
      return this.thing ? this.thing.text : this.now.name;
    },
  },
  find(key) {
    return kidAt(this.kids.filter(isBar), key);
  },
  keys() {
    return this.kids.filter(isBar).map((k) => k.text);
  },
  verbs: {
    /** Another thing at the head of this row. */
    put(x) {
      const old = this.thing;
      this.thing = x;
      this.kid(x);
      if (old) this.unkid(old);
      return x;
    },
  },
});

export function makeLane([thing, ...bars]) {
  const isPart = thing instanceof Node;
  const l = lane(isPart ? '' : String(thing));
  if (isPart) l.thing = thing;
  l.setKids([...(isPart ? [thing] : []), ...bars.map((given) => bar(...given))]);
  return l;
}

/** One of these by its number, from 1 or from the end by -1, or by its words. */
export function kidAt(kids, key) {
  if (typeof key === 'number') return kids[key < 0 ? kids.length + key : key - 1];
  return kids.find((kid) => kid.text === String(key)) ?? null;
}

/** How wide the widest thing is that ever stands at the head of this row. */
function headWidth(pen, l) {
  const things = l.pieces.filter((kid) => !isBar(kid));
  const name = l.thing ? 0 : pen.measure(l.now.name, WORD_STYLE);
  return Math.max(0, name, ...things.map((kid) => kid.naturalSize?.w ?? 0));
}

const HEAD_GAP_PX = 36;

/** The room before the lanes: the widest name or part at the head of a row. */
export const widestHead = (lanes, pen) =>
  Math.max(0, ...lanes.kids.map((l) => headWidth(pen, l))) + HEAD_GAP_PX;
