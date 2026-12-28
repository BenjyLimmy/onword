// How long things take, in seconds, and how fast they may go.
// A time that only one file needs is a constant there.

import { RAMP } from './easing.js';

/** What goes from one place to another. */
export const TRAVEL = {
  /**
   * The most px a second that an eye follows with ease;
   * and the same for a mark with no words on it to read.
   */
  speed: 800,
  mark: 1200,
  /** The highest speed on a way, as a multiple of the mean one. */
  peak: 1 / (1 - RAMP),
  /** The least seconds that a new picture takes to its places. */
  picture: 1,
  /**
   * What would need more seconds goes out at its old place and comes in at the new one, unless it
   * is a message on its line.
   */
  most: 1.8,
};

/** px that can be gone in that time. */
export const FARTHEST = TRAVEL.speed * TRAVEL.most * (1 - RAMP);

/** From the end of a word to the beginning of the next one. */
export const REST = {
  sentence: 0.65,
  line: 0.85,
  /** Before the other one speaks. */
  turn: 1,
  question: 1.15,
  /** Between the last movement of a new picture and the next word. */
  picture: 0.5,
};

/** So long a silence is awkward, and refuses the film. */
export const SILENT = {
  spoken: 2,
  /** With estimated times less, so that what passes then passes with the voice too. */
  estimated: 1.9,
  /**
   * So much longer when a new picture comes in it, or the
   * picture makes room: there is something to look at.
   */
  picture: 0.6,
};

/**
 * A finished step stands still so long before the next one begins: first the cause, then the
 * effect, then time to take it in.
 */
export const STAND = 1;

/** How long a change lasts. */
export const LAST = {
  state: 0.42,
  enter: 0.5,
  leave: 0.5,
  swap: 0.42,
  turn: 0.6, // a word of a drawing: the old one fades, then the new one comes
  untie: 0.3,
  move: 0.8,
  far: 1.25,
  change: 1.0,
  camera: 1.2,
  shortest: 0.6,
  easy: 1.4, // a change takes so long where the next one leaves it the time
  calm: 2.4, // and no longer than so: what comes in more slowly is behind its word
  longest: 4, // what fills the words about it: a visit, a wave
  lead: 0.15,
  ahead: 1,
  wait: 0.4,
  stagger: 0.08,
  staggerAll: 0.8,
  hold: 2,
  over: 0.95, // what is ended is seen to be, before something is there anew by the same function
};
