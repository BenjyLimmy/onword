// The recorder. The body of a film runs, and every change is written down at the time of its word.
// src/stage holds what happens to the picture. Where things stand is worked out afterwards
// (src/layout), and frames are drawn from the record (src/frame).

import { brush, createPen, themes } from '../draw/index.js';
import { createFrame } from '../frame/index.js';
import { solve } from '../layout/index.js';
import { explain, lineOf, near, quote, site } from '../problems.js';
import { NAME } from '../project.js';
import { HOME, onItsWay, Stage } from '../stage/index.js';
import { clock, LAST, STAND, Track } from '../time/index.js';
import { aboutDuring } from './about.js';
import { cues } from './cues.js';
import { journeys } from './journeys.js';
import { lookAhead } from './look-ahead.js';
import { messages } from './messages.js';
import { MOST_READING_S, narration } from './narration.js';
import { series } from './series.js';
import { stops } from './stops.js';
import { unseen } from './unseen.js';

const HUES = ['blue', 'green', 'yellow', 'red', 'purple', 'teal'];
/** Seconds to read a word on the screen. */
const READ_WORD_S = 0.22;
/** More than that is no rest for every picture of a film. */
const MOST_REST_S = 4;
/** Changes that only point to something: nobody waits for them. */
const POINTING = ['mark', 'focus', 'camera'];

export class Film extends Stage {
  /** What the runs before this one found out (look-ahead.js); null in the first. */
  lastRun = null;

  // what is written down, in the order of the narration
  nodes = [];
  overlays = [];
  lines = [];
  cues = [];
  events = [];
  sounds = [];
  runs = [];
  /** What goes on by itself: `value` or `node`, its `rate`, from `t` `until`. */
  flows = [];
  values = [];
  problems = [];
  /** The seconds of the frames in which something could not be drawn. */
  undrawn = [];
  /** The parts of the film: { t, until, title, found, line }; until: the end of the rest on its card. */
  chapters = [];
  /** What pause() and think() asked for: { from, until, isToThink, site, adds }; of a pause() of the author its `site`, and the seconds that it `adds` to those that pass there anyway. */
  rests = [];

  // the picture
  root = null;
  pictures = [];
  camera = new Track(HOME, onItsWay);
  /**
   * What stays where it is on the screen, whatever the camera does: { node, from, until }. What
   * `leaves` with a picture is seen as that was, with the `keys` of its camera, from which src/frame
   * makes its `view`.
   */
  docked = [];
  marks = [];
  focuses = [];

  // for the layout: when something changes its size or place, and how long it takes
  steps = [];
  closesUpAt = new Set();
  entrances = [];
  flights = [];
  ways = [];
  /** What a part can only work out from where things stand. */
  whenPlaced = [];
  landed = [];
  paces = new Map();
  apart = new Map();
  /** The lines that found no room to go round something: { line, leg, side }, `line`: its place in the overlays. */
  detours = new Map();
  briefStates = [];
  /** The changes of values and of drawings, for unseen.js. */
  trackChanges = [];
  /** Changes with seconds of their own of what was not on the stage: { node, d, t, cue, site }. */
  movedUnseen = [];
  moveSeconds = LAST.move;

  /** Where the recording is, in seconds. */
  t = 0;
  /** Nothing moves yet: nobody has spoken. */
  still = true;
  cue = null;
  speaking = null;
  /** When the next cue comes, or the sentence is over: until then a change may last. */
  limit = 0;
  sentenceEnd = 0;
  /** From when on the next line may be said. */
  lineFrom = 0;
  /** Until when the new words on the screen are being read. */
  readableAt = 0;
  /** When everything written so far is over; and the same without marks, focus and camera. */
  settled = 0;
  actionEnd = 0;
  /** The last step: when it was over, and whether something went somewhere in it. */
  step = { t: 0, moves: false };
  busy = { until: 0 };
  /** What arrived last in this cue, until what comes next has waited for it. */
  arrival = null;
  /** Something was sent or shown since the last line, or in this cue. */
  went = false;
  /** What was sent last and has landed; and what was sent together with it. */
  volley = null;
  /** The most that a change may take while a mark goes from thing to thing. */
  visitPace = Infinity;
  /** The seconds of a way that has to land at its word. */
  wayToLand = null;
  waveCount = 0;
  mute = 0;

  constructor(title, options = {}, times, from, lastRun) {
    super();
    const { colours = {}, terms = {}, theme = 'paper', sounds = 'all', rest } = options;
    Object.assign(this, { title, terms, times, lastRun });
    this.pictureRest = this.restOf(rest, from);
    this.theme = this.themeCalled(theme, from);
    this.hearsNamedOnly = this.isNamedOnly(sounds, from);
    this.colours = {};
    this.tints = new Map();
    for (const [name, value] of Object.entries(colours)) {
      const [hue, ...words] = Array.isArray(value) ? value : [value];
      if (!HUES.includes(hue)) {
        this.problem(`the colour ${name} is "${hue}"`, `use one of ${HUES.join(', ')}`, from);
        continue;
      }
      this.colours[name] = hue;
      for (const word of words) this.tints.set(String(word), hue);
    }
  }

  /** The look of the film, which a flag of the command can overrule. */
  themeCalled(name, from) {
    if (Object.hasOwn(themes, name)) return name;
    const known = Object.keys(themes).map((one) => `theme: '${one}'`);
    this.problem(`the theme "${name}" is not there`, `write ${known.join(' or ')}`, from);
    return 'paper';
  }

  /** For so many seconds everything in a picture stands before a new one takes its place; undefined where the film does not say it: then it is STAND for what moved, and nothing for a ring or the camera. */
  restOf(seconds, from) {
    const isFit = Number.isFinite(seconds) && seconds >= STAND && seconds <= MOST_REST_S;
    if (seconds === undefined || isFit) return seconds;
    this.problem(
      `rest is ${quote(seconds)}`,
      `write rest: 1.4, from ${STAND} to ${MOST_REST_S} s: so long each picture stands still before it goes; one that needs longer gets rest(3) behind its last sentence`,
      from,
    );
    return undefined;
  }

  /** Whether of all sounds only those are heard that the author names. */
  isNamedOnly(sounds, from) {
    if (!['all', 'named'].includes(sounds)) {
      this.problem(
        `sounds is ${quote(sounds)}`,
        "write sounds: 'named', then only what has { sound: ... } is heard, and state: 'no'; without it every step is",
        from,
      );
    }
    return sounds === 'named';
  }

  register(node) {
    this.nodes.push(node);
    if (node.def.overlay) this.overlays.push(node);
  }

  /** One recorder for the whole film, with what the parts expect of it. */
  pen() {
    this.brush ??= brush(createPen(), this.tints);
    return this.brush;
  }

  /**
   * `at`: a remembered site or a line number; without it, the line being run. The same `kind` on
   * one line is told once.
   */
  problem(what, fix, at, kind = what) {
    const line = typeof at === 'number' ? at : lineOf(at ?? site());
    const key = `${kind}|${line}`;
    if (this.problems.some((p) => p.key === key)) return;
    this.problems.push({ key, line, what, fix });
  }

  hue(name) {
    if (typeof name === 'function') return () => this.colours[name()] ?? null;
    if (this.colours[name]) return this.colours[name];
    const names = Object.keys(this.colours);
    this.problem(
      `"${name}" is not a colour of this film`,
      names.length
        ? `it declares ${near(name, names).join(', ')}; or add ${name}: 'blue' to colours`
        : `declare it: film(title, { colours: { ${name}: 'blue' } }, ...)`,
    );
    return null;
  }

  /** `where`: a remembered site or a line number, for an error that has no place in the film. */
  crash(error, where = 0, who = '') {
    const [what, fix] = explain(error);
    const line = lineOf(error, where);
    this.problem(
      who ? `${who}: ${what}` : what,
      line ? fix : `${fix} (inside ${NAME}, ${placeIn(error)})`,
      line || where,
    );
  }

  /** Something stops while a frame is drawn, which then lacks it. */
  crashInFrame(error, node) {
    this.undrawn.push(clock.t);
    if (lineOf(error)) {
      this.crash(error, node.site, node.title);
      return;
    }
    const [what] = explain(error);
    this.problem(
      `${node.title} cannot be drawn at ${clock.t.toFixed(1)} s: ${what}`,
      `this is a fault of ${NAME} and not of the film: tell of it with this line, ${placeIn(error)}`,
      node.site,
      `undrawn ${node.title} ${what}`,
    );
  }

  /**
   * Writes down that something changes: for the rests
   * between lines, the checks, and what must stay bright.
   * `track`: what was changed, where it may be that nobody sees it.
   */
  note(node, t, d, kind, track) {
    if (this.isUnseen(node, kind, track, t, d)) {
      this.events.push({ t, d, node, kind, cue: this.cue, passing: true, isUnseen: true });
      return;
    }
    this.settled = Math.max(this.settled, t + d);
    if (!POINTING.includes(kind) && !this.still) {
      this.actionEnd = Math.max(this.actionEnd, t + d);
      if (!this.cue) this.step = { t: this.actionEnd, moves: true };
    }
    if (this.cue) {
      this.cue.settled = Math.max(this.cue.settled, t + d);
      this.cue.from = Math.min(this.cue.from, t);
    }
    this.events.push({
      t,
      d,
      node,
      kind,
      cue: this.cue,
      counts: kind === 'value' || (kind === 'change' && node.counting),
    });
    for (let n = node; n && !n.def.layout; n = n.home?.parent ?? n.maker) {
      n.changes ??= [];
      n.changes.push([t, t + d, n === node ? null : node]);
    }
  }

  /** Whether a thing, or what it stands in, is on its way at t. */
  moving(node, t) {
    this.arrangements ??= this.events.filter((e) => e.kind === 'arrange');
    const isUnderWay = (change) => t > change.t && t < change.t + change.d;
    for (let n = node; n; n = n.home?.parent) {
      if (this.arrangements.some((e) => e.node === n && isUnderWay(e))) return true;
      if (n.homes.some((home) => isUnderWay(home) || home.slot?.keys.some(isUnderWay))) return true;
      if (n.def.movedBy?.some((name) => n.tracks[name].keys.some(isUnderWay))) return true;
    }
    return false;
  }

  /** New words on screen: the next line waits until they could be read. */
  toRead(node, t) {
    const words = node.def.reads?.call(node) ?? 0;
    if (words && !this.still && this.speaking) {
      this.readableAt = Math.max(this.readableAt, t + words * READ_WORD_S);
    }
  }

  /**
   * The kinds are in src/sound/effects.js. src/sound/schedule.js thins them out, so a part asks for
   * every sound it may have. Gives the sound, if there is one at this moment. `isPicture`: it goes
   * with a new picture, and gives way where much is heard.
   */
  sound(kind, t, gain = 1, isPicture = undefined) {
    if (this.still || this.mute) return undefined;
    const cue = this.cue ? this.cues.length : undefined;
    const sound = { kind, t, gain, part: this.chapters.length, isPicture, cue };
    this.sounds.push(sound);
    return sound;
  }

  /** A sound that the author gave its name, or the one of what fails: heard also with sounds: 'named'. `at`: where it is written; `isListed`: with the value at which it is heard, beside others. */
  namedSound(kind, t, { at = site(), isListed = false } = {}) {
    const sound = this.sound(kind, t);
    if (sound) Object.assign(sound, { isNamed: true, line: lineOf(at), isListed });
    return sound;
  }

  finish() {
    this.nodes = this.nodes.filter((node) => !node.isOnlyPlace);
    this.events = this.events.filter(({ node }) => !node?.isOnlyPlace);
    const readBy = Math.min(this.readableAt, this.lineFrom + MOST_READING_S);
    const over = Math.max(this.lineFrom, this.settled, readBy) + LAST.hold;
    this.duration = Math.max(over, this.stillUntil());
    for (const value of new Set(this.flows.map((flow) => flow.value))) value?.finish(this.duration);
    joinSuccessive(this.marks, this.lines.at(-1)?.end, (a, b) => a.owner === b.owner);
    joinSuccessive(this.focuses, this.lines.at(-1)?.end, () => true);
    for (const focus of this.focuses) focus.about = aboutDuring(this, focus);
    for (const mark of this.marks) arriveWithCount(this, mark);
    solve(this);
    const frames = createFrame(this);
    if (this.hearsNamedOnly) this.sounds = this.sounds.filter(({ isNamed }) => isNamed);
    this.sounds.sort((a, b) => a.t - b.t);
    this.problems.sort((a, b) => a.line - b.line);
    return Object.assign(this, frames);
  }
}

const placeIn = (error) => String(error.stack).split('\n')[1]?.trim();

/**
 * Two marks, or two focuses, in close succession are one that moves on. The last one stays: nothing
 * moves after the last word.
 */
function joinSuccessive(list, lastWord, isSame) {
  list.sort((a, b) => a.from - b.from);
  for (const a of list) if (a.until === lastWord) a.until = Infinity;
  list.forEach((a, i) => {
    const next = list.slice(i + 1).find((b) => isSame(a, b));
    if (next && next.from > a.until && next.from - a.until < 0.9) a.until = next.from;
  });
}

/** A mark and the count beside it arrive together. */
function arriveWithCount(film, mark) {
  for (const e of film.events) {
    if (e.counts && Math.abs(e.t - mark.from) < 0.12) {
      mark.d = Math.min(e.d, mark.until - mark.from);
    }
  }
}

Object.assign(
  Film.prototype,
  narration,
  cues,
  journeys,
  series,
  stops,
  messages,
  lookAhead,
  unseen,
);
