// Verbs of every shape that say where it is and name its sides.
import { clamp, problem, rig } from '../../part/index.js';
import { nothing, quote } from '../../problems.js';
import { clock } from '../../time/index.js';
import { boundsOf, middleOf, poseAlong, rotate } from './points.js';
import { side } from './side.js';

export const COMMON_OPTIONS = ['as', 'state', 'label', 'at', 'corner', 'fill', 'name'];
/** Of a line, which has no face. */
export const LINE_OPTIONS = COMMON_OPTIONS.filter((name) => name !== 'fill');
/** Of words, which are a label themselves. */
export const WORDS_OPTIONS = LINE_OPTIONS.filter((name) => name !== 'label');

/**
 * The sides of the box round a shape. `out` is where their
 * words stand, `from` which end of the words is at the point.
 */
const BOX_SIDES = {
  'top left': ({ x0, y1 }) => ({ at: [x0, y1], out: [0, 1], from: 1 }),
  'top right': ({ x1, y1 }) => ({ at: [x1, y1], out: [0, 1], from: -1 }),
  'bottom left': ({ x0, y0 }) => ({ at: [x0, y0], out: [0, -1], from: 1 }),
  'bottom right': ({ x1, y0 }) => ({ at: [x1, y0], out: [0, -1], from: -1 }),
  top: ({ x0, x1, y1 }) => boxSide([x0, y1], [x1, y1], [0, 1]),
  bottom: ({ x0, x1, y0 }) => boxSide([x0, y0], [x1, y0], [0, -1]),
  left: ({ x0, y0, y1 }) => boxSide([x0, y0], [x0, y1], [-1, 0]),
  right: ({ x1, y0, y1 }) => boxSide([x1, y0], [x1, y1], [1, 0]),
};
const boxSide = (from, to, out) => ({
  at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2],
  out,
  line: [from, to],
});

export const whereVerbs = {
  /** Where it is, and how far it is turned: { x, y, a }. */
  pose(s = this.read()) {
    const { steps, go, at } = s;
    if (!steps.length) return { x: at[0], y: at[1], a: 0 };
    const i = clamp(Math.floor(go + 1e-9), 0, steps.length - 1);
    return poseAlong(steps[i], clamp(go - i));
  },
  /** Where all its moves so far lead to. */
  end() {
    const steps = this.tracks.steps.target();
    const at = this.tracks.at.target();
    return steps.length ? poseAlong(steps.at(-1), 1) : { x: at[0], y: at[1], a: 0 };
  },
  /**
   * Its outlines, sides and box in units, for this moment. `own` is the
   * outline round its own middle, `put` takes a point of it to its place.
   */
  geometry() {
    if (this.geometryClock === clock.id && clock.t !== Infinity) return this.geometryNow;
    const s = this.read();
    const { x, y, a } = this.pose(s);
    const put = (point) => {
      const [turnedX, turnedY] = a ? rotate(point, a) : point;
      return [turnedX + x, turnedY + y];
    };
    const own = this.def.outline.call(this, s);
    const rings = own.rings.map((ring) => ring.map(put));
    const box = boundsOf(rings.some((ring) => ring.length) ? rings.flat() : [[x, y]]);
    this.geometryClock = clock.id;
    this.geometryNow = { ...own, own, put, a, rings, at: [x, y], box };
    return this.geometryNow;
  },
  /** { at, line, out, from, seen, solid } of a side; for any other name the middle. */
  sideOf(key, { own, put, a, box }) {
    const found = own.sides?.[key];
    if (found) {
      return {
        ...found,
        line: found.line?.map(put),
        at: put(found.at),
        out: found.out && rotate(found.out, a),
      };
    }
    if (Object.hasOwn(BOX_SIDES, key)) return BOX_SIDES[key](box);
    return { at: own.middle ? put(own.middle) : middleOf(box) };
  },
  sideNames() {
    return [
      ...Object.keys(this.geometry().own.sides ?? {}),
      'center',
      'top',
      'bottom',
      'left',
      'right',
      'top left',
      'top right',
    ];
  },

  /** Words at a side, or in the middle; `as` draws the side in that colour too. */
  label(where, text, { as, size } = {}) {
    if (text === undefined) {
      return this.label(this.def.name === 'segment' ? 1 : 'center', where, { as, size });
    }
    const { film } = rig;
    const had = this.kids.some((kid) => kid.def === side.def && kid.tracks.key.target() === where);
    const isNew = !had && film && film.onStage(this);
    const node = this.sideNode(where, isNew);
    if (node.isNothing) return node;
    const { tracks } = node;
    if (size) tracks.big.first = size;
    if (isNew) {
      // it comes as a whole, drawn along its side
      tracks.text.first = text?.isValue ? () => text.now : text;
      if (as !== undefined) {
        tracks.as.first = film.hue(as);
        tracks.drawn.first = 1;
      }
      film.add(node);
    } else {
      node.change('text', text);
      if (as !== undefined) {
        node.as(as);
        node.setOwn({ drawn: 1 });
      }
    }
    // the storyboard calls a shape by the words in its middle
    if (where === 'center' && typeof text === 'string' && !this.tracks.name.first) {
      this.tracks.name.first = text;
    }
    this.def.afterLabel?.call(this, where, node);
    return node;
  },
  sideNode(key, hidden) {
    const had = this.kids.find((kid) => kid.def === side.def && kid.tracks.key.target() === key);
    if (had) return had;
    const names = this.sideNames();
    if (!names.includes(key) && !names.includes(String(key))) {
      problem(
        `${this.title} has no side ${quote(key)}`,
        `it has ${[...new Set(names)].map(quote).join(', ')}`,
      );
      return nothing;
    }
    const node = side(key);
    node.shape = this;
    node.maker = this;
    if (hidden) {
      node.owner = this;
      node.seen.first = 0;
    }
    this.setKids([...this.kids, node]);
    return node;
  },
};
