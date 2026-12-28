// What the viewer is pointed to: the mark, the focus, the camera.

import { flat, Node, Span } from '../part/index.js';
import { nothing, quote, site } from '../problems.js';
import { LAST } from '../time/index.js';
import { beginNear, closeTo, dock, fly, HOME, justShown, tellIfStill } from './camera.js';

/** A link that was swapped is spoken of by the one that stands in its place. */
const newest = (thing) => (thing.heir ? newest(thing.heir) : thing);

/** What the camera goes to: a part, or all parts of a list together. */
function oneOf(film, given) {
  if (!Array.isArray(given) && !given?.isMany) return given;
  const parts = flat([given]).filter((x) => x !== nothing && !x?.isNothing);
  const wrong = parts.find((x) => !(x instanceof Node));
  if (wrong !== undefined || !parts.length) {
    film.problem(
      `zoom() takes parts, and got ${wrong === undefined ? 'an empty list' : quote(wrong)}`,
      "write zoom([a, map.at('b')]), or zoom() for the whole picture",
    );
    return null;
  }
  const nodes = parts.flatMap((x) => x.nodes ?? x);
  return nodes.length > 1 ? new Span(parts[0].owner ?? parts[0], nodes) : nodes[0];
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

  /**
   * `d`: the seconds of the flight. `keep`: what stays where it is on the screen meanwhile. Right
   * after show() the picture begins there, unless the flight has seconds of its own.
   */
  zoom(given, times, { d, keep = [] } = {}) {
    const x = oneOf(this, given);
    if (x === null) return;
    // without a thing, a window that was narrowed opens again
    const windows = x ? [] : this.nodes.filter((n) => n.def.zoom && this.onStage(n));
    for (const n of windows) n.def.zoom.call(n);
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
    if (d !== undefined && !(d >= 0)) {
      this.problem(`zoom() takes seconds as d, not ${quote(d)}`, 'write zoom(x, { d: 3 })');
      return;
    }
    const picture = x && !this.still && !(d > 0) ? justShown(this) : null;
    const { t } = picture ?? this;
    if (x) dock(this, t, keep, x);
    else if (keep.length) {
      this.problem('zoom() goes back, and then nothing has to be kept', 'write keep on the way in');
    }
    const to = x ? () => closeTo(x, times) : HOME;
    const lasts = picture ? beginNear(this, picture, to) : fly(this, t, to, d);
    if (!windows.length) tellIfStill(this, x, { t, lasts, site: site(), begins: !!picture });
    this.note(null, t, lasts, 'camera');
    this.events.at(-1).goal = x ?? null;
  },
};
