// How one prop of a part gets another value.

import { alias, icons } from '../draw/index.js';
import { near, quote } from '../problems.js';
import { isLive, KINDS, LAST } from '../time/index.js';
import { saysEnd, tellsEnd } from './ends.js';
import { making } from './node.js';
import { known } from './options.js';
import { problem, rig } from './rig.js';
import { STATES } from './states.js';

/** A state that is replaced sooner is not seen. */
const BRIEF_S = 0.4;
/** Between two sounds of a pen that writes. */
const WRITE_EVERY_S = 0.2;
const REFUSED = Symbol('refused');

/** A label of 0 is a word like any other; only an empty one is none. */
function asWords(label) {
  if (isLive(label)) return () => asWords(label());
  return typeof label === 'number' ? String(label) : label;
}

/**
 * The value that a prop takes for what was given. What
 * it cannot take is REFUSED, and the author is told.
 */
function accepted(node, name, given, known) {
  const kind = node.kinds[name];
  const { convert } = KINDS[kind];
  let value = given?.isValue ? () => given.now : given;
  if (convert) value = convert(value);
  if (name === 'label') value = asWords(value);
  if (name === 'as' && value != null && !known && rig.film) return rig.film.hue(value);
  if (isLive(value)) return value;
  if (name === 'value' && kind === 'count' && value != null && !Number.isFinite(value)) {
    problem(
      `${node.def.name}() needs a number, not ${quote(value)}`,
      'give a number, a function or a value()',
    );
    return REFUSED;
  }
  if (name === 'state' && value != null && !STATES.includes(value)) {
    problem(`"${value}" is not a state`, `use one of ${STATES.join(', ')}`);
    return REFUSED;
  }
  if (kind === 'icon' && value && !icons[value]) return iconCalled(value);
  return value;
}

function iconCalled(name) {
  if (alias[name]) return alias[name];
  const names = near(name, [...Object.keys(icons), ...Object.keys(alias)], 8);
  const nearest = [...new Set(names.map((n) => alias[n] ?? n))].slice(0, 6);
  problem(`there is no icon "${name}"`, `the nearest are ${nearest.join(', ')}`);
  return REFUSED;
}

/**
 * Whether a part needs less room with the new value of
 * this prop, as far as that can be told before the layout.
 */
function givesRoom(node, name, value) {
  const { def } = node;
  if (def.layout) return name !== 'label';
  if (def.carrier || (name === 'state' && def.framed)) return false;
  if (def.name === 'custom' && KINDS[node.kinds[name]].isNumber) return false;
  return isLess(value, node.tracks[name].target());
}

function isLess(now, before) {
  if (typeof now === 'number' && typeof before === 'number') return now < before;
  if (isLive(now) || isLive(before)) return true;
  return String(now ?? '').length < String(before ?? '').length;
}

/** The message that has just brought these words to a card. */
function messageWith(node, name, value) {
  const isMain = node.def.card && name === node.def.main && !isLive(value);
  return isMain && node.home?.parent && rig.film.delivered(node.home.parent, value);
}

/** Writes down a state that nobody has time to see, for the checks. */
function noteBrief(node, name, start) {
  const { film } = rig;
  const last = node.tracks[name].keys.at(-1);
  if (film.still || film.visitPace !== Infinity || !last?.by) return;
  const sameMoment = last.by === film.cue && start === last.t;
  if (start - last.t < BRIEF_S && !sameMoment) {
    film.briefStates.push({ node, name, value: last.to, t: last.t, next: start, cue: film.cue });
  }
}

/**
 * For a new colour or state of something that was there before: when it is seen, so that what
 * follows from it can wait.
 */
function noteTurn(node, name, start, d) {
  const { film } = rig;
  const { cue } = film;
  if ((name !== 'as' && name !== 'state') || film.still) return;
  if (cue?.quiet && cue.shows) return;
  if (node.shown < start - 0.02) cue?.turns.push({ node, t: start, seen: start + d * 0.75 });
}

function soundOf(node, name, value, start, d) {
  const { film } = rig;
  if (name === 'typed') {
    for (let at = start; at < start + d; at += WRITE_EVERY_S) film.sound('write', at);
  } else if (name === 'state' && value === 'no') {
    film.namedSound('no', start);
  } else if (name === 'state' && value === 'ok') {
    film.sound('ok', start);
  } else if (KINDS[node.kinds[name]].d === LAST.state) {
    film.sound('tick', start, 0.6);
  }
}

/** With this value somebody is there again. */
export const isBeginning = (node, name, value) =>
  tellsEnd(node, name) && !saysEnd(node, name, value);

export const changing = {
  /** The same as set(), for the verbs of a part: also what no author may set. */
  setOwn(props) {
    for (const [name, value] of Object.entries(props)) this.change(name, value);
    return this;
  },

  /** Numbers go there while the words about them are said, or in `d` seconds. */
  goThere(props, options) {
    const { d = 'long' } = known(options, ['d'], `${this.def.name}.to()`);
    rig.film?.noteIfUnseen(this, d);
    for (const [name, value] of Object.entries(props)) this.change(name, value, { d });
    return this;
  },

  /**
   * Somebody is there anew. What this very function has ended is seen to be over before that, so the
   * one line `web.set({ state: 'ghost' }); web.reset();` stops a thing and starts another one.
   */
  beginAnew() {
    const { ended } = this;
    if (!ended || !rig.film?.cue || ended.cue !== rig.film.cue) return;
    this.ready = Math.max(this.ready, ended.t + LAST.over);
    this.begins = this.ready;
    this.ended = null;
  },

  /** Moves one prop. Its kind decides how; `d` seconds, `ease` and `t` override that. */
  change(name, given, { d, ease, t, known } = {}) {
    const { film } = rig;
    const track = this.tracks[name];
    const value = accepted(this, name, given, known);
    if (value === REFUSED) return;
    if (making === this || !film) {
      track.first = value;
      return;
    }
    if (film.cue && !film.onStage(this)) prepare(this, film.cue, name);
    if (!isLive(value) && Object.is(track.target(), value)) return;
    if (isBeginning(this, name, value)) this.beginAnew();
    if (film.onStage(this)) changeInSight(this, name, value, { d, ease, t });
    else changeOutOfSight(this, name, value);
  },
};

/** Writes down for the checks that a state was given its value in this cue while the thing was out of sight, also where that is the one it had. */
function prepare(node, cue, name) {
  node.preparedAt ??= new Map();
  node.preparedAt.set(cue, (node.preparedAt.get(cue) ?? new Set()).add(name));
}

/** Out of sight it is ready when the picture sets out. */
function changeOutOfSight(node, name, value) {
  const { film } = rig;
  const start = film.t - film.early(film.cue, []);
  if (KINDS[node.kinds[name]].room) node.touched.push(Math.max(start, 0));
  node.tracks[name].key(Math.max(start, node.gone), 0, value);
}

/** What says whether a change is seen: only a drawing of the author's may have a state that it does not show. */
const trackInDoubt = ({ def }, track) => (def.name === 'custom' ? track : undefined);

function changeInSight(node, name, value, given) {
  const { film } = rig;
  const { cue } = film;
  const { def } = node;
  const track = node.tracks[name];
  const kind = KINDS[node.kinds[name]];
  // the frame of a layout comes or goes with its label, as fast as its things make room for it
  const framing = name === 'label' && def.layout && !track.target() !== !value;
  if (cue && kind.room && !framing) cue.shrinks ||= givesRoom(node, name, value);

  const asked = (given.t ?? film.reachedAt(node)) - (framing ? film.early(cue, []) : 0);
  let start = Math.max(asked, node.readyAt);
  let d = given.d ?? (framing ? LAST.move : kind.d);
  const message = messageWith(node, name, value);
  if (message) {
    start = film.land(message, node, start);
    d = LAST.state / 2;
  }
  if (d === 'long') d = film.untilNext(start);
  // what begins anew comes in its colour
  if (film.still || (name === 'as' && start === node.begins)) d = 0;

  if (kind.room) node.touched.push(start);
  if (kind.whole) {
    noteBrief(node, name, start);
    track.finishBy(start);
  }
  // what a wave had still to do to it: the later line of the film wins
  while (track.keys.length && track.keys.at(-1).t > start) track.keys.pop();
  track.key(start, d, value, given.ease).keys.at(-1).by = cue;
  if (def.layout && kind.room) film.steps.push(start);
  noteTurn(node, name, start, d);
  if (saysEnd(node, name, value)) node.ended = { cue, t: start };
  node.counting = node.kinds[name] === 'count';
  film.note(node, start, d, 'change', trackInDoubt(node, track));
  if (name === def.main) film.toRead(node, start + d);
  soundOf(node, name, value, start, d);
}
