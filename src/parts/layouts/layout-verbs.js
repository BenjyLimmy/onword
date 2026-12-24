// The verbs of every layout, which change what stands in it.

import { flat, isOptions, Node, problem, rig } from '../../part/index.js';
import { quote } from '../../problems.js';
import { isEnded } from '../shared/ended.js';

export const VERB_OPTIONS = {
  add: ['from', 'copy', 'before'],
  insert: ['from', 'copy'],
  swap: ['from', 'copy'],
};

export const layoutVerbs = {
  /** At the end, or `{ before: y }`: in front of y, which stands in this layout. */
  add(...things) {
    const { before, ...options } = isOptions(things.at(-1)) ? things.pop() : {};
    things = flat(things);
    const others = this.kids.filter((k) => !things.includes(k));
    const i = before === undefined ? others.length : others.indexOf(before);
    if (i < 0) {
      problem(
        `${before?.title ?? quote(before)} is not in ${this.title}`,
        `before takes a part of this very layout: ${this.kids.map((k) => k.title).join(', ') || 'it is empty'}`,
      );
      return things[0];
    }
    this.setKids(others.toSpliced(i, 0, ...things), options);
    return things[0];
  },
  /** To place i, counted from 1; -1 is before the last one. */
  insert(i, ...things) {
    const options = isOptions(things.at(-1)) ? things.pop() : {};
    const { length } = this.kids;
    things = flat(things);
    const at = indexOfPlace(i, length);
    if (!Number.isInteger(at) || at < 0 || at > length) {
      problem(
        `${this.title} has no place ${quote(i)}`,
        `it holds ${length}: give 1 to ${length + 1}`,
      );
      return things[0];
    }
    this.setKids(this.kids.toSpliced(at, 0, ...things), options);
    return things[0];
  },
  remove(...things) {
    things = flat(things);
    this.setKids(this.kids.filter((k) => !things.includes(k)));
    return things[0];
  },
  /** The new one stands where the old one stood; nobody else moves. */
  swap(old, fresh, options) {
    if (!(fresh instanceof Node) || !this.kids.includes(old)) {
      problem(
        fresh instanceof Node
          ? `${old?.title ?? quote(old)} is not in ${this.title}`
          : `${quote(fresh)} in swap() is not a part`,
        'write .swap(old, fresh): the old one stands in this very layout',
      );
      return fresh;
    }
    const lines = linesOfEnded(this, old);
    this.setKids(
      this.kids.map((k) => (k === old ? fresh : k)),
      options,
    );
    for (const line of lines) goOnTo(line, old, fresh, this.readyAt);
    return fresh;
  },
  fold() {
    return this.set({ folded: 1 });
  },
  unfold() {
    return this.set({ folded: 0 });
  },
};

/** The lines with traffic to a part that is ended: it goes on to the one that comes in its place. */
function linesOfEnded(layout, old) {
  const { film } = rig;
  if (!film?.onStage(layout) || !isEnded(old, Math.max(film.t, old.readyAt))) return [];
  return film.overlays.filter((x) => x.traffic?.rate && x.ends.includes(old) && film.onStage(x));
}

/** At t, when there is somebody again. */
function goOnTo(line, old, fresh, t) {
  const { film } = rig;
  const now = film.t;
  film.t = Math.max(now, t);
  line.swap(old, fresh);
  film.t = now;
}

function indexOfPlace(i, length) {
  if (i === 'last') return length - 1;
  return i < 0 ? length + i : i - 1;
}
