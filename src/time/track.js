// A value moved by keys.

import { clock } from './clock.js';
import { mix, smooth } from './easing.js';

/** Whether a value is a function that is read at every frame. */
export const isLive = (v) => typeof v === 'function' && !v.isShape;
const current = (v) => (isLive(v) ? v() : v);

/** So short a time that a speed is even in it. */
const INSTANT_S = 1e-3;
/** So often a stretch is halved to find a second in it. */
const HALVINGS = 30;
/** So much of a way may be missing at its end by the rounding of numbers. */
const ROUNDING = 1e-9;
/** Whether a key sets a rate and has no end: the value goes on. */
const flows = (key) => key.rate !== undefined;

/**
 * A value that changes in time. Keys are kept in their order; each moves the value, whatever it is
 * by then, towards `to` in `d` seconds; or lets it go on at a `rate` until the next one.
 */
export class Track {
  /** `blend(a, b, p)` says what lies between two values. */
  constructor(first, blend = mix) {
    this.first = first;
    this.blend = blend;
    this.keys = [];
  }

  key(t, d, to, ease = smooth) {
    return this.insert({ t, d, to, ease });
  }

  /** From t on `rate` more in every second; its speed gets there evenly within `d` seconds. */
  flow(t, d, rate) {
    return this.insert({ t, d, rate });
  }

  /** The flow that goes on until t gets the rate with which it is at `v` then. Gives the rate, if there is a way to go. */
  reach(t, v) {
    const i = this.indexBegun(t);
    const key = this.keys[i];
    if (!key || !flows(key) || key.t === t) return undefined;
    const lasts = t - key.t;
    key.d = Math.min(key.d, lasts / 2);
    const begins = this.at(key.t, this.blend, i - 1);
    key.rate = (v - begins - (this.speedBefore(i) * key.d) / 2) / (lasts - key.d / 2);
    return key.rate;
  }

  /** The second at which it is at `v`, on a way from one second to another that does not turn back; undefined when it never is. */
  when(v, from, until) {
    const begins = this.at(from);
    const way = this.at(until) - begins;
    const share = (v - begins) / way;
    if (!(share > -ROUNDING && share < 1 + ROUNDING)) return undefined;
    let [before, after] = [from, until];
    for (let i = 0; i < HALVINGS; i++) {
      const middle = (before + after) / 2;
      if ((this.at(middle) - begins) / way < share) before = middle;
      else after = middle;
    }
    return after;
  }

  insert(key) {
    let i = this.keys.length;
    while (i > 0 && this.keys[i - 1].t > key.t) i--;
    this.keys.splice(i, 0, key);
    for (const later of this.keys) delete later.begins;
    return this;
  }

  /** What `fn` finds as if these keys had never been written. */
  without(gone, fn) {
    const { keys } = this;
    const forget = () => {
      for (const one of keys) delete one.begins;
    };
    this.keys = keys.filter((one) => !gone.includes(one));
    forget();
    try {
      return fn();
    } finally {
      this.keys = keys;
      forget();
    }
  }

  /** Everything that it ever is or goes to; of what goes on, where that begins. */
  values() {
    const reached = (key, i) => (flows(key) ? this.at(key.t, this.blend, i - 1) : key.to);
    return [this.first, ...this.keys.map(reached)];
  }

  /** Index of the last key that began by t, or -1. */
  indexBegun(t) {
    let i = this.keys.length - 1;
    while (i >= 0 && this.keys[i].t > t) i--;
    return i;
  }

  /** The value once every change that began by t is over. What goes on is where it is at t. */
  target(t = Infinity) {
    const i = this.indexBegun(t);
    if (i < 0) return this.first;
    const key = this.keys[i];
    if (!flows(key)) return key.to;
    return this.at(t === Infinity ? key.t : t);
  }

  /** The value at t. `last`: the last key that counts. */
  at(t, blend = this.blend, last = this.indexBegun(t)) {
    const { keys } = this;
    let over = last;
    while (over >= 0 && !flows(keys[over]) && t < keys[over].t + keys[over].d) over--;
    let value = this.base(over, t);
    for (const key of keys.slice(over + 1, last + 1)) {
      const share = (t - key.t) / key.d;
      value = blend(value, current(key.to), key.ease(share), key, share);
    }
    return value;
  }

  /** The same from t on with these of its keys, and with what its functions give now: it goes on as it was, whatever is written or moved later. */
  goingOn(t, keys) {
    const over = keys.findLastIndex((key) => key.t + key.d <= t);
    const own = new Track(current(this.first), this.blend);
    own.keys = keys.slice(Math.max(over, 0)).map((key) => ({ ...key, to: current(key.to) }));
    return own;
  }

  /** What key i makes of the value when nothing after it counts. */
  base(i, t) {
    if (i < 0) return current(this.first);
    const key = this.keys[i];
    if (!flows(key)) return current(key.to);
    key.begins ??= { value: this.at(key.t, this.blend, i - 1), speed: this.speedBefore(i) };
    const { value, speed } = key.begins;
    const past = Math.max(t - key.t, 0);
    if (past >= key.d) return value + (speed * key.d) / 2 + key.rate * (past - key.d / 2);
    return value + speed * past + ((key.rate - speed) * past ** 2) / (2 * key.d);
  }

  /** How fast it went when key i began, in units a second. What was set in that very moment is a jump and no speed. */
  speedBefore(i) {
    const { t } = this.keys[i];
    const before = Math.min(this.indexBegun(t - INSTANT_S), i - 1);
    const gone = this.at(t, this.blend, before) - this.at(t - INSTANT_S, this.blend, before);
    return gone / INSTANT_S;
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
