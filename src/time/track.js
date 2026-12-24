// A value moved by keys.

import { clock } from './clock.js';
import { mix, smooth } from './easing.js';

/** Whether a value is a function that is read at every frame. */
export const isLive = (v) => typeof v === 'function' && !v.isShape;
const current = (v) => (isLive(v) ? v() : v);

/**
 * A value that changes in time. Keys are kept in their order; each moves the value, whatever it is
 * by then, towards `to` in `d` seconds.
 */
export class Track {
  /** `blend(a, b, p)` says what lies between two values. */
  constructor(first, blend = mix) {
    this.first = first;
    this.blend = blend;
    this.keys = [];
  }

  key(t, d, to, ease = smooth) {
    let i = this.keys.length;
    while (i > 0 && this.keys[i - 1].t > t) i--;
    this.keys.splice(i, 0, { t, d, to, ease });
    return this;
  }

  /** Everything that it ever is or goes to. */
  values() {
    return [this.first, ...this.keys.map(({ to }) => to)];
  }

  /** Index of the last key that began by t, or -1. */
  indexBegun(t) {
    let i = this.keys.length - 1;
    while (i >= 0 && this.keys[i].t > t) i--;
    return i;
  }

  /** The value once every change that began by t is over. */
  target(t = Infinity) {
    const i = this.indexBegun(t);
    return i < 0 ? this.first : this.keys[i].to;
  }

  /** The value at t. */
  at(t, blend = this.blend) {
    const { keys } = this;
    const last = this.indexBegun(t);
    let over = last;
    while (over >= 0 && t < keys[over].t + keys[over].d) over--;
    let value = current(over < 0 ? this.first : keys[over].to);
    for (const key of keys.slice(over + 1, last + 1)) {
      const share = (t - key.t) / key.d;
      value = blend(value, current(key.to), key.ease(share), key, share);
    }
    return value;
  }

  read(blend) {
    return clock.settled ? current(this.target(clock.t)) : this.at(clock.t, blend);
  }

  /** Makes a running change finish by t, for values that cannot be caught half way. */
  finishBy(t) {
    // two in one moment: only the last is seen
    this.keys = this.keys.filter((k) => !(k.t === t && k.d));
    for (const k of this.keys) if (k.t + k.d > t && k.t < t) k.d = t - k.t;
  }

  get end() {
    let end = -Infinity;
    for (const k of this.keys) end = Math.max(end, k.t + k.d);
    return end;
  }
  get live() {
    return isLive(this.first) || this.keys.some((k) => isLive(k.to));
  }
}
