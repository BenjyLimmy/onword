// What a part is: props that move over time, kids it arranges, and the verbs every part has.
// How to write one: docs/making-a-part.md.

import { called, site } from '../problems.js';
import { clock, isLive, Track } from '../time/index.js';
import { known, readArgs } from './options.js';
import { readNow } from './reading.js';
import { madeOutsideFilm, problem, rig } from './rig.js';

let ids = 0;
export let making = null;

/** What a thing stands in; before it has a place, what made it. */
const outerOf = (node) => node.home?.parent ?? node.maker;

/** A prop that only the verbs of a part move: a film cannot begin with it, what another part makes can. */
const isForOnwordOnly = ({ def, maker }, name) =>
  !maker && !!def.doc && !!def.hidden?.includes(name);

/** One option, as it was given to the function that makes the part. */
function giveOption(node, name, value) {
  const { def } = node;
  if (name === 'size' && def.sizes === false && value !== undefined) {
    problem(
      `${def.name}() has no size`,
      def.sizesWhy ?? 'it takes the room there is; leave size out',
    );
  } else if (node.tracks[name] && !isForOnwordOnly(node, name)) {
    node.change(name, value);
  } else if (!def.takes.includes(name)) {
    known({ [name]: 1 }, def.offers, `${def.name}()`);
  }
}

export class Node {
  constructor(def, given) {
    this.def = def;
    this.id = ++ids;
    this.s = {};
    this.readAtClock = 0;
    this.placedAtClock = 0;
    this.placement = null;
    this.site = making ? making.site : site();
    this.maker = making;
    this.tracks = {};
    this.kinds = def.kinds;
    this.names = Object.keys(def.kinds);
    this.members = new Track([]);
    this.ever = new Set(); // kids, all kids there ever were, and what it ever held
    this.extras = new Track([]); // held and attached parts
    this.homes = [];
    this.seen = new Track(1);
    this.touched = [];
    this.ready = 0;
    this.gone = -1;
    this.shown = Infinity;
    if (def.overlay) this.seen.first = 0;
    if (rig.running) rig.film.register(this);
    else if (!rig.isAsked) madeOutsideFilm.add(this);
    const outer = making;
    making = this;
    try {
      const props = readArgs(def, given);
      for (const name of this.names) this.tracks[name] = new Track(def.defaults[name]);
      for (const name of Object.keys(props)) giveOption(this, name, props[name]);
      def.make?.call(this, props);
    } finally {
      making = outer;
    }
  }

  /**
   * The props as they are now: true state while the body runs, the frame's values while drawing.
   */
  get now() {
    return this.read();
  }

  read() {
    if (this.readAtClock === clock.id && clock.t !== Infinity) return this.s;
    this.readAtClock = clock.id;
    return readNow(this);
  }

  get kids() {
    return this.members.target();
  }

  /** Its kids, and all kids there ever were: what it is made of, without what it holds at its side. */
  get pieces() {
    if (!this.extras.keys.length) return [...this.ever];
    const beside = new Set(this.extras.values().flat());
    return [...this.ever].filter((kid) => !beside.has(kid));
  }

  /** The kids from now on, in this order: new ones enter, missing ones leave, the others slide. */
  setKids(list, options) {
    const { film } = rig;
    if (making === this || !film) {
      this.members.first = list;
      for (const kid of list) this.ever.add(kid);
      return this;
    }
    film.membership(this, list, options);
    return this;
  }

  kid(part, { hidden = false, ...options } = {}) {
    if (hidden) {
      part.seen.first = 0;
      part.owner = this;
      part.maker ??= this;
    }
    this.setKids([...this.kids, part], options);
    return part;
  }

  unkid(part) {
    this.setKids(this.kids.filter((k) => k !== part));
    return part;
  }

  /** Runs fn for each thing, one shortly after the other. */
  wave(things, fn, options) {
    rig.film.wave(things, fn, options);
    return this;
  }

  /** The mark goes from thing to thing until the next cue; each(thing, n) runs when it is there. */
  visit(things, each) {
    rig.film.visit(this, things, each);
    return this;
  }

  /**
   * Time passes: fn(start, seconds) is told when, and
   * what the author writes next waits for the end.
   */
  journey(seconds, fn, what, fast) {
    return rig.film.journey(this, seconds, fn, what, fast);
  }

  get home() {
    return this.homes[this.homes.length - 1];
  }
  homeAt(t) {
    const { homes } = this;
    let i = homes.length - 1;
    while (i > 0 && homes[i].t > t) i--;
    return homes[i];
  }
  get readyAt() {
    let ready = 0;
    for (let n = this; n; n = n.home?.parent) ready = Math.max(ready, n.ready);
    return ready;
  }
  get text() {
    const words = this.tracks[this.def.main ?? 'label']?.target();
    if (words == null || typeof words === 'object') return '';
    return String(isLive(words) ? words() : words);
  }
  get title() {
    return called(this, rig.film);
  }
  /** Some of its words follow a value and are written anew at every frame. */
  get counted() {
    return this.names.some((name) => this.kinds[name] === 'text' && this.tracks[name].live);
  }
  /**
   * A layout with a label draws a frame round what is
   * in it, from the moment at which it gets the label.
   */
  get framed() {
    return this.framedAt(clock.t);
  }
  framedAt(t) {
    return !!this.def.layout && !!this.tracks.label.target(t);
  }
  within(other) {
    for (let n = this; n; n = outerOf(n)) if (n === other) return true;
    return false;
  }
  /** The part this piece belongs to: the outermost one that is not a layout. */
  get whole() {
    let whole = this;
    let around = outerOf(this);
    while (around && !around.def.layout && !around.def.overlay) {
      whole = around;
      around = outerOf(around);
    }
    return whole;
  }

  /** A part made outside the film's body starts every build as it was made. */
  renew() {
    for (const name of this.names) this.tracks[name].keys.length = 0;
    // without the form it got to fit the frame
    for (const [name, value] of this.asked ?? []) this.tracks[name].first = value;
    this.asked = null;
    this.close = false;
    this.members.keys.length = 0;
    this.extras.keys.length = 0;
    this.seen.keys.length = 0;
    this.homes.length = 0;
    this.touched.length = 0;
    this.ready = 0;
    this.gone = -1;
    this.shown = Infinity;
    this.waits = false;
    this.naturalSize = null;
    this.rooms = null;
    this.hug = null;
    this.readAtClock = 0;
    this.placedAtClock = 0;
    this.ever = new Set(this.members.first);
  }
}
