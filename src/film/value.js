// A quantity that several things may depend on: value(12).

import { known, madeOutsideFilm, rig } from '../part/index.js';
import { quote, site } from '../problems.js';
import { clock, LAST, linear, Track } from '../time/index.js';

/** Seconds in which a flow gets to its new rate, when the author does not say it. */
const TURN_S = LAST.move;

export class Value {
  constructor(first) {
    this.track = new Track(first);
    this.changes = [];
    this.site = site();
    rig.film?.values.push(this);
    if (!rig.running) madeOutsideFilm.add(this);
  }
  get isValue() {
    return true;
  }
  get now() {
    clock.watch?.add(this);
    // while the body runs, what goes on is where it is at this word
    if (clock.t === Infinity && this.flowing && rig.film) return this.track.at(rig.film.t);
    return this.track.read();
  }
  set(v, options) {
    known(options, [], 'value().set()');
    return this.move(v, () => 0);
  }
  /** Goes there while the words about it are said, or in `d` seconds. */
  to(v, options) {
    const { d } = known(options, ['d'], 'value().to()');
    checkSeconds(d, `.to(${v}`, 14);
    return this.move(v, (film) => (d >= 0 ? d : film.wayOfValue(this)));
  }
  /**
   * Goes there at a constant rate until the sentence ends, or in `d` seconds. `lands`: what goes on
   * by itself is there at this word.
   */
  run(v, options) {
    const { d: given, lands } = known(options, ['d', 'lands'], 'value().run()');
    if (lands) return this.landOn(v, given);
    checkSeconds(given, `.run(${v}`, 14);
    if (given >= 0) return this.move(v, () => given, linear);
    const { film } = rig;
    const d = film && !film.still ? Math.max(film.sentenceEnd - film.t, LAST.shortest) : 0;
    if (d) film.runs.push({ value: this, to: v, t: film.t, end: film.t + d, site: site() });
    return this.move(v, () => d, linear);
  }
  /**
   * Goes on at so much a second, through every rest, until it gets another rate or goes somewhere.
   * The narration does not wait for it. It gets to its rate softly, in `d` seconds; 0 holds it.
   */
  flow(rate, options) {
    const { d = TURN_S } = known(options, ['d'], 'value().flow()');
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
    const { t } = film;
    const turn = film.still ? 0 : d;
    this.endFlow(t);
    this.track.flow(t, turn, rate);
    this.flowing = film.flow({ value: this, rate, turn });
    if (!rate) this.endFlow(t);
    return this;
  }
  /** What goes on gets the rate with which it is at `v` at this word, and ends there. */
  landOn(v, d) {
    const { film } = rig;
    if (!film) return this.set(v);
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
    return this.set(v);
  }
  /** What went on until now ends here. */
  endFlow(t) {
    if (this.flowing) this.flowing.until = t;
    this.flowing = null;
  }
  move(v, seconds, ease) {
    const { film } = rig;
    if (!film) {
      this.track.first = v;
      return this;
    }
    const d = film.still ? 0 : seconds(film);
    const { t } = film;
    this.endFlow(t);
    this.track.key(t, d, v, ease);
    if (d) {
      this.changes.push([t, t + d]);
      film.note(null, t, d, 'value', this.track);
      film.events.at(-1).value = this;
    }
    return this;
  }
  renew() {
    this.track.keys.length = 0;
    this.changes.length = 0;
    this.flowing = null;
  }
}

function checkSeconds(d, call, example) {
  if (d === undefined || d >= 0) return;
  rig.film?.problem(
    `${call}, { d: ${d} }): d is how many seconds the change takes`,
    `write ${call.split('(')[0]}(${example}, { d: 0.3 })`,
  );
}
