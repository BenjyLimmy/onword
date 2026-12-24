// What the viewer is pointed to: the mark, the focus, the camera.

import { site } from '../problems.js';
import { LAST } from '../time/index.js';
import { closeTo, dock, fly, HOME } from './camera.js';

/** A link that was swapped is spoken of by the one that stands in its place. */
const newest = (thing) => (thing.heir ? newest(thing.heir) : thing);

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

  /** `d`: the seconds of the flight. `keep`: what stays where it is on the screen meanwhile. */
  zoom(x, times, { d, keep = [] } = {}) {
    // without a thing, a window that was narrowed opens again
    if (!x) for (const n of this.nodes) if (n.def.zoom && this.onStage(n)) n.def.zoom.call(n);
    let around = x?.home?.parent;
    while (around && !around.def.zoom) around = around.home?.parent;
    if (around) {
      if (d !== undefined || keep.length) {
        this.problem(
          `zoom() to something in ${around.title} narrows its window and moves no camera`,
          'leave d and keep out',
        );
      }
      around.def.zoom.call(around, x, times);
      return;
    }
    if (x) dock(this, this.t, keep, x);
    const lasts = fly(this, this.t, x ? () => closeTo(x, times) : HOME, d);
    this.note(null, this.t, lasts, 'camera');
    this.events.at(-1).goal = x ?? null;
  },
};
