// What the viewer is pointed to: the mark, the focus, the camera.

import { rig } from '../part/index.js';
import { site } from '../problems.js';
import { clamp, LAST } from '../time/index.js';

/** The camera on the whole frame: x and y of its middle, and how many times closer it is. */
export const HOME = [960, 540, 1];

/** A link that was swapped is spoken of by the one that stands in its place. */
const newest = (thing) => (thing.heir ? newest(thing.heir) : thing);

const MOST_ZOOM = 2.2;
/** px that a thing may fill when the camera is close to it. */
const FILLED = { w: 1728, h: 888 };

/** The camera close to a thing, without showing what lies outside the frame. */
function closeTo(x, times) {
  const box = rig.film.place(x);
  const w = box.w * box.k;
  const h = box.h * box.k;
  const zoom = times ?? clamp(Math.min(FILLED.w / w, FILLED.h / h), 1, MOST_ZOOM);
  const inside = (middle, half) => clamp(middle, half / zoom, 2 * half - half / zoom);
  return [inside(box.x + w / 2, HOME[0]), inside(box.y + h / 2, HOME[1]), zoom];
}

export const attention = {
  aim(list, x) {
    if (x.passing && !this.onStage(x)) {
      this.reveal(x);
      x.passing = false; // pointed at, it is more than a carrier
    }
    if (!this.onStage(x)) {
      this.problem(`${x.title} is not in the picture here`, 'show it first');
      return null;
    }
    const aim = {
      from: Math.max(this.t + (this.cue?.before ?? 0), x.readyAt),
      until: Infinity,
      line: this.speaking ? this.speaking.index : this.lines.length,
      site: site(),
    };
    list.push(aim);
    return aim;
  },

  mark(target, { hold = false } = {}) {
    const aim = this.aim(this.marks, target);
    if (!aim) return;
    Object.assign(aim, { target, owner: target.whole, hold, askedAt: this.t });
    for (const m of this.marks) {
      // two that are marked in one function are marked together
      const isOlder = m.owner === aim.owner && m.askedAt < aim.askedAt;
      if (isOlder && m.until > aim.from) m.until = aim.from;
    }
    this.note(target, aim.from, LAST.state, 'mark');
  },

  focus(given, { hold = false } = {}) {
    const things = given.map(newest);
    let from = this.t;
    if (things.length) {
      const [aim] = things.map((x, i) => this.aim(i ? [] : this.focuses, x));
      if (!aim) return;
      Object.assign(aim, { things, hold });
      from = aim.from;
      this.note(null, from, LAST.state, 'focus');
    }
    for (const f of this.focuses) if (f.from < from && f.until > from) f.until = from;
  },

  zoom(x, times) {
    // without a thing, a window that was narrowed opens again
    if (!x) for (const n of this.nodes) if (n.def.zoom && this.onStage(n)) n.def.zoom.call(n);
    let around = x?.home?.parent;
    while (around && !around.def.zoom) around = around.home?.parent;
    if (around) {
      around.def.zoom.call(around, x, times);
      return;
    }
    this.camera.key(this.t, this.still ? 0 : LAST.camera, x ? () => closeTo(x, times) : HOME);
    this.note(null, this.t, LAST.camera, 'camera');
  },
};
