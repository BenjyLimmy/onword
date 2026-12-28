// A quantity that several things may depend on: value(12).

import {
  checkSeconds,
  heardAt,
  isOptions,
  known,
  knownSound,
  madeOutsideFilm,
  rig,
} from '../part/index.js';
import { quote, site } from '../problems.js';
import { clock, LAST, linear, Track } from '../time/index.js';

/** Seconds in which a flow gets to its new rate, when the author does not say it. */
const TURN_S = LAST.move;

export class Value {
  constructor(first) {
    this.track = new Track(first);
    this.changes = [];
    /** What its last movement is heard with. */
    this.heard = [];
    /** The values at which what goes on is heard: { name, v, site, seen, isPassed, isReplaced }. */
    this.awaited = [];
    /** Since when it goes on by itself, or comes to rest after that. */
    this.flowsFrom = undefined;
    /** A drawing that follows it goes over into another case, { at, t, d }: `at` is the moment at which that was written. */
    this.leap = undefined;
    /** What is written next begins when that is over. */
    this.ready = 0;
    /** The second for which it is read in place of the present one: see seenAt(). */
    this.asOf = undefined;
    this.site = site();
    rig.film?.values.push(this);
    if (!rig.running) madeOutsideFilm.add(this);
  }
  get isValue() {
    return true;
  }
  get now() {
    clock.watch?.add(this);
    if (this.asOf !== undefined) return this.track.at(this.asOf);
    // while the body runs, what goes on is where it is at this word
    if (clock.t === Infinity && this.flowing && rig.film) return this.track.at(rig.film.t);
    return this.track.read();
  }
  set(v, options) {
    known(options, [], 'value().set()');
    const { film } = rig;
    if (film && !film.still && this.leap?.at === film.t) return this.leapTo(v);
    return this.move(v, () => 0);
  }
  /**
   * A drawing that follows it starts its case again at the second t, and fades for d seconds. What
   * was set in this very moment, or is now, is so from the middle on, when nobody sees it.
   */
  leapWith(leap) {
    this.leap = leap;
    const last = this.track.keys.at(-1);
    const isSetNow = last?.d === 0 && last.t === leap.at && last.isSet;
    if (isSetNow) this.track.keys.pop();
    return isSetNow ? this.leapTo(last.to) : this;
  }
  leapTo(v) {
    const { t, d } = this.leap;
    this.endFlow(t);
    this.track.key(t + d / 2, 0, v);
    this.leap.moved.add(this);
    this.ready = t + d;
    return this;
  }
  /** Goes there while the words about it are said, or in `d` seconds, and is heard with this `sound`. */
  to(v, options) {
    const { d, sound } = known(options, ['d', 'sound'], 'value().to()');
    checkSeconds(d, `.to(${v}`, 14);
    return this.move(v, (film) => (d >= 0 ? d : film.wayOfValue(this)), { sound });
  }
  /**
   * Goes there at a constant rate until the sentence ends, or in `d` seconds. `lands`: what goes on
   * by itself is there at this word.
   */
  run(v, options) {
    const { d: given, lands, sound } = known(options, ['d', 'lands', 'sound'], 'value().run()');
    if (lands) return this.landOn(v, given, sound);
    checkSeconds(given, `.run(${v}`, 14);
    if (given >= 0) return this.move(v, () => given, { ease: linear, sound });
    const { film } = rig;
    const t = film && Math.max(film.t, this.ready);
    const d = film && !film.still ? Math.max(film.sentenceEnd - t, LAST.shortest) : 0;
    if (d) film.runs.push({ value: this, to: v, t, end: t + d, site: site() });
    return this.move(v, () => d, { ease: linear, sound });
  }
  /**
   * Goes on at so much a second, through every rest, until it gets another rate or goes somewhere.
   * The narration does not wait for it. It gets to its rate softly, in `d` seconds; 0 holds it.
   * `sound`: as in hear(), but only with values; they are waited for at every later rate too.
   */
  flow(rate, options) {
    const { d = TURN_S, sound } = known(options, ['d', 'sound'], 'value().flow()');
    const { film } = rig;
    checkSeconds(d, `.flow(${rate}`, 200);
    if (!Number.isFinite(rate)) {
      film?.problem(
        `.flow(${quote(rate)}): how much more it is after each second`,
        'write .flow(2), .flow(-0.5), and .flow(0) to hold it',
      );
      return this;
    }
    if (!film) return this;
    const t = Math.max(film.t, this.ready);
    const turn = film.still ? 0 : d;
    this.endFlow(t);
    if (sound !== undefined) this.waitFor(sound, rate);
    this.track.flow(t, turn, rate);
    this.flowing = film.flow({ value: this, rate, turn, t });
    if (!rate) this.endFlow(t);
    this.flowsFrom = t;
    return this;
  }
  /** What goes on gets the rate with which it is at `v` at this word, and ends there. */
  landOn(v, d, sound) {
    const { film } = rig;
    if (!film) return this.set(v);
    const from = this.flowing?.t;
    const rate = this.flowing ? this.track.reach(film.t, v) : undefined;
    const isFlowing = rate !== undefined;
    if (isFlowing) this.flowing.rate = rate;
    if (!isFlowing || d !== undefined) {
      const why = isFlowing
        ? 'its way begins where it began to flow, so it takes no d'
        : 'nothing goes on here that could be there at this word';
      film.problem(
        `.run(${v}, { lands: true }): ${why}`,
        `write .flow(2) at the word at which it begins, and .run(${v}, { lands: true }) at the word at which it is there`,
      );
    }
    return this.move(v, () => 0, { sound, from });
  }
  /** What went on until now ends here, and what it would have been heard with later is not heard. */
  endFlow(t) {
    if (this.flowing) this.flowing.until = t;
    this.flowing = null;
    const late = this.heard.filter((sound) => sound?.t > t + 1e-6);
    this.heard = [];
    this.hearFlow(t);
    if (late.length) rig.film.sounds = rig.film.sounds.filter((sound) => !late.includes(sound));
  }
  /** `sound`: the name of one, or under each name the values at which it is heard: { no: [10, 30], ok: 40 }. */
  hear(sound, from, until) {
    const { film } = rig;
    if (film.still) return;
    const moments = isOptions(sound)
      ? momentsIn(sound).map(([name, v]) => [name, this.passes(v, from, until)])
      : heardAt(knownSound(sound), from, until - from).map((t) => [sound, t]);
    this.heard = moments
      .filter(([, t]) => t !== undefined)
      .map(([name, t]) => film.namedSound(name, t, { isListed: isOptions(sound) }));
  }
  /** The second of a movement at which it is at `v`. */
  passes(v, from, until) {
    const t = this.track.when(v, from, until);
    if (t === undefined) {
      const [first, last] = [from, until].map((end) => inShort(this.track.at(end)));
      tellMissed(v, `this movement goes from ${first} to ${last}`);
    }
    return t;
  }
  /** From now on what goes on is heard at these values, and no more at those before them. */
  waitFor(sound, rate) {
    const { film } = rig;
    if (!isOptions(sound)) {
      if (!knownSound(sound)) return;
      film.problem(
        `.flow(${rate}, { sound: ${quote(sound)} }): what goes on has no end at which it could be heard`,
        `write the values at which it is heard: .flow(${rate}, { sound: { ${sound}: [10, 30] } })`,
      );
      return;
    }
    for (const one of this.awaited) one.isReplaced = true;
    if (film.still) return;
    for (const [name, v] of momentsIn(sound))
      this.awaited.push({ name, v, site: site(), seen: [] });
  }
  /** How far it went on by itself is known now, and with it when it was where it is heard. */
  hearFlow(until) {
    const from = this.flowsFrom;
    this.flowsFrom = undefined;
    if (from === undefined) return;
    for (const one of this.awaited) {
      one.seen.push(this.track.at(from), this.track.at(until));
      const t = one.isPassed ? undefined : this.track.when(one.v, from, until);
      if (t === undefined) continue;
      one.isPassed = true;
      if (!one.isReplaced) rig.film.namedSound(one.name, t, { at: one.site, isListed: true });
    }
  }
  /** At the end of the film: what was never passed is told. */
  finish(end) {
    this.hearFlow(end);
    for (const { v, site, seen, isPassed } of this.awaited) {
      const [least, most] = [Math.min(...seen), Math.max(...seen)].map(inShort);
      if (!isPassed) tellMissed(v, `what goes on here is between ${least} and ${most}`, site);
    }
  }
  /** `from`: when it began to move, if that was before this word. */
  move(v, seconds, { ease, sound, from } = {}) {
    const { film } = rig;
    if (!film) {
      this.track.first = v;
      return this;
    }
    const d = film.still ? 0 : seconds(film);
    const t = Math.max(film.t, this.ready);
    this.endFlow(t);
    this.track.key(t, d, v, ease);
    if (!d) this.track.keys.at(-1).isSet = true;
    if (d) {
      this.changes.push([t, t + d]);
      film.note(null, t, d, 'value', this.track);
      film.events.at(-1).value = this;
    }
    this.hear(sound, from ?? t, t + d);
    return this;
  }
  renew() {
    this.track.keys.length = 0;
    this.changes.length = 0;
    this.leap = undefined;
    this.ready = 0;
    this.flowing = null;
    this.heard = [];
    this.awaited = [];
    this.flowsFrom = undefined;
  }
}

const inShort = (x) => Math.round(x * 100) / 100;

/** { no: [10, 30], ok: 60 } as [['no', 10], ['no', 30], ['ok', 60]]; a sound that there is not is told. */
const momentsIn = (sound) =>
  Object.entries(sound)
    .filter(([name]) => knownSound(name))
    .flatMap(([name, values]) => [values].flat().map((v) => [name, v]));

function tellMissed(v, way, at) {
  rig.film.problem(
    `a sound at ${quote(v)} is not heard: ${way}`,
    'write values that it passes, such as { sound: { tick: [20, 40] } }',
    at,
  );
}
