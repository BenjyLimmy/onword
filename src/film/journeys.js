// What takes time on its way, and what waits for it.

import { site } from '../problems.js';
import { fastest } from '../stage/index.js';
import { LAST, STAND, TRAVEL } from '../time/index.js';

/** Between two things that one function sends one after the other: they are one step. */
const CHAIN_S = 0.4;
/** What goes less far changes in its place. */
export const FAR_PX = 120;

export const journeys = {
  /**
   * Something goes somewhere, and what the author writes next
   * waits until it is there. `fn(start, d)` is told when.
   * `fast(t, d)`: its highest speed in px a second, for a
   * way that takes longer than `seconds` when it is long.
   */
  journey(node, seconds, fn, what = node?.title ?? 'a change', fast) {
    if (this.cue) this.cue.went = true;
    this.went = true;
    this.beat(CHAIN_S);
    const start = Math.max(this.t, node?.readyAt ?? 0);
    const d = secondsOf(this, node, seconds, fast, start);
    fn?.(start, d);
    this.t = Math.max(this.t, start + d);
    this.occupy(this.t, what);
    this.arrived();
    this.note(node, start, d, 'journey');
    return { t: start, d };
  },

  /**
   * Seconds for a way: `least`, or as long as an eye needs to follow it. How far it leads is known
   * only when everything has its place, so from the second run of the body on.
   */
  way(kind, node, least, fast, t = this.t) {
    if (this.still || !(least > 0)) return least;
    const { group, key } = keyOfWay(this, kind, node);
    const d = Math.max(least, this.lastRun?.long.get(key) ?? 0);
    this.ways.push({ kind, group, key, least, t, d, fast, cue: this.cue });
    return d;
  },

  /**
   * Seconds for a value that changes: as long as the words about it, however far something goes with
   * it. How far that is, is written down: what goes a long way is a step, which has to stand.
   */
  wayOfValue(value) {
    const d = this.untilNext(this.t);
    if (!d) return d;
    const { group, key } = keyOfWay(this, 'value', null);
    const fast = (from, long) =>
      (fastest(this, from, long, { value }) * TRAVEL.speed) / TRAVEL.mark;
    this.ways.push({ kind: 'value', group, key, least: d, t: this.t, d, fast, cue: this.cue });
    return d;
  },

  /** Something goes on from now, or from its `t`, until its record gets an end. Nobody waits for it. */
  flow({ t = this.t, ...record }) {
    const { cue } = this;
    const flow = { ...record, t, until: Infinity, cue };
    this.flows.push(flow);
    this.events.push({
      t,
      d: record.turn,
      node: record.node ?? null,
      kind: 'flow',
      cue,
      flow,
      passing: true,
    });
    if (cue) {
      cue.settled = Math.max(cue.settled, t + record.turn);
      cue.from = Math.min(cue.from, t);
    }
    return flow;
  },

  occupy(until, what) {
    if (until > this.busy.until) this.busy = { until, what, site: site(), cue: this.cue };
  },

  /** Something is where it was going: see beat(). Who made it go may add `clear`: from when on it is out of the way of the next. */
  arrived() {
    this.arrival = this.cue && { cue: this.cue, t: this.t };
  },

  /**
   * In one function, what arrived last and what that brought
   * about is seen first; then the next thing sets out.
   */
  beat(rest = STAND) {
    const { arrival } = this;
    if (this.still || !arrival || arrival.cue !== this.cue) return;
    if (this.lines[arrival.cue.line].quick || this.t < arrival.t - 0.01) return;
    this.arrival = null;
    const ready = (rest < STAND ? arrival.t : this.actionEnd) + rest;
    this.t = Math.max(this.t, ready, arrival.clear ?? 0);
  },

  /** How long what is written at t takes to its places, for the layout. */
  paceAt(t) {
    return this.paces.get(t.toFixed(4)) ?? LAST.move;
  },

  setPace(t, d) {
    const key = t.toFixed(4);
    this.paces.set(key, Math.max(this.paces.get(key) ?? 0, d));
  },

  /** Runs fn as if it were `seconds` later, without anyone waiting for it. */
  later(seconds, fn) {
    const { t, settled, actionEnd } = this;
    const { length } = this.events;
    this.t = t + seconds;
    fn();
    Object.assign(this, { t, settled, actionEnd });
    for (const e of this.events.slice(length)) e.after = true;
  },
};

/** The same way has the same key in every run of the body. */
function keyOfWay(film, kind, node) {
  const group = `${film.cues.length}|${kind}|${node?.def ? film.nodes.indexOf(node) : ''}`;
  const nth = film.ways.filter((w) => w.group === group).length;
  return { group, key: `${group}|${nth}` };
}

function secondsOf(film, node, seconds, fast, start) {
  if (film.still) return 0;
  if (film.wayToLand != null) return film.wayToLand;
  const least = seconds === 'long' ? film.long(start) : seconds;
  return fast && least ? film.way('journey', node, least, fast, start) : least;
}
