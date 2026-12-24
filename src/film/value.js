// A quantity that several things may depend on: value(12).

import { madeOutsideFilm, rig } from '../part/index.js';
import { site } from '../problems.js';
import { clock, LAST, linear, Track } from '../time/index.js';

export class Value {
  constructor(first) {
    this.track = new Track(first);
    this.changes = [];
    if (!rig.running) madeOutsideFilm.add(this);
  }
  get isValue() {
    return true;
  }
  get now() {
    clock.watch?.add(this);
    return this.track.read();
  }
  set(v) {
    return this.move(v, () => 0);
  }
  /** Goes there while the words about it are said, or in `d` seconds. */
  to(v, { d } = {}) {
    checkSeconds(d, `.to(${v}`, 14);
    return this.move(v, (film) => (d >= 0 ? d : film.wayOfValue(this)));
  }
  /** Goes there at a constant rate until the sentence ends. */
  run(v) {
    const { film } = rig;
    const d = film && !film.still ? Math.max(film.sentenceEnd - film.t, LAST.shortest) : 0;
    if (d) film.runs.push({ value: this, to: v, t: film.t, end: film.t + d, site: site() });
    return this.move(v, () => d, linear);
  }
  move(v, seconds, ease) {
    const { film } = rig;
    if (!film) {
      this.track.first = v;
      return this;
    }
    const d = film.still ? 0 : seconds(film);
    const { t } = film;
    this.track.key(t, d, v, ease);
    if (d) {
      this.changes.push([t, t + d]);
      film.note(null, t, d, 'value');
      film.events.at(-1).value = this;
    }
    return this;
  }
  renew() {
    this.track.keys.length = 0;
    this.changes.length = 0;
  }
}

function checkSeconds(d, call, example) {
  if (d === undefined || d >= 0) return;
  rig.film?.problem(
    `${call}, { d: ${d} }): d is how many seconds the change takes`,
    `write ${call.split('(')[0]}(${example}, { d: 0.3 })`,
  );
}
