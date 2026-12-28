// A cue: the functions written at one word, run at the moment that they may begin.

import { lineOf, lineText } from '../problems.js';
import { clamp, LAST, STAND } from '../time/index.js';

/** Seconds that a change may come after its word because of what is on its way. */
export const LATE = 1;

export const cues = {
  run(cue, fns) {
    const { lastRun } = this;
    const i = this.cues.length;
    const followsAtOnce = this.lines[cue.line].quick || lastRun?.landings?.has(i);
    const rest = followsAtOnce ? 0 : this.restBefore(i);
    // the cue before may have had to wait
    cue.t = Math.max(startOf(this, cue, rest), this.cues.at(-1)?.t ?? 0);
    const still = this.stillUntil();
    const free = cue.at - Math.max(this.settled, this.step.t + rest, still) - 0.02;
    cue.ahead = cue.quiet
      ? clamp(cue.quiet, 0, free)
      : clamp(Math.min(lastRun?.headStarts?.get(i) ?? 0, free), 0, LAST.ahead);
    cue.landing = lastRun?.landings?.get(i);
    cue.lead =
      cue.landing && clamp(cue.at - Math.max(this.settled, still) - 0.02, 0, cue.landing.long);
    cue.shows = !cue.landing && !!lastRun?.shows.has(i);
    // what a function changes before its show changes with
    // the new picture, which may set out before the word
    cue.before = cue.shows ? cue.ahead : 0;
    cue.turns = [];
    cue.ways = [];
    cue.on = new Set();
    cue.whenDone = [];
    cue.settled = cue.t;
    cue.from = cue.t;

    this.went = false;
    this.t = cue.t - cue.before;
    this.limit = cue.limit;
    this.cue = cue;
    this.cues.push(cue);
    for (const fn of fns) {
      try {
        fn();
      } catch (error) {
        this.crash(error, cue.source);
      }
    }
    // the parts say now what these functions made of them, and nothing later yet
    for (const look of cue.whenDone) look();
    const step = lastRun?.steps.get(i);
    if (step) {
      this.step = {
        // what comes only when its place is free ends later than this run knows yet
        t: Math.max(this.actionEnd, cue.t + (step.long ?? 0)),
        moves: step.moves,
      };
    }
    if (cue.landing) checkLanding(this, cue, free);
  },

  /**
   * Seconds that the step before cue i has to stand, when
   * something went somewhere in it or does in this one, or when a new picture takes its place.
   * Small changes, each in its place, are one step. Known from the second run of the body on.
   */
  restBefore(i) {
    const { steps, shows } = this.lastRun ?? {};
    const now = steps?.get(i);
    if (this.pictureRest && shows?.has(i)) return this.pictureRest;
    return now && (this.step.moves || now.moves) ? STAND : 0;
  },

  /** Seconds until the next cue or the end of the sentence, for what fills the words about it. */
  long(start) {
    if (this.still) return 0;
    if (this.cue?.shows) return LAST.state;
    return clamp(this.limit - start, Math.min(LAST.shortest, this.visitPace), LAST.longest);
  },

  /**
   * Seconds for a change with .to(), whatever it changes: as long as the words about it, but over
   * in time for the next step, so that no word waits for it. Near the end of a sentence it goes on
   * into the silence. In one function with a new picture it is short: that has the new state from
   * its start.
   */
  untilNext(start) {
    if (this.still || this.cue?.shows || this.visitPace < Infinity) return this.long(start);
    // between two lines nobody speaks, and the next one waits for it
    if (!this.cue) return LAST.move;
    const words = Math.max(this.limit, start + LAST.easy);
    return clamp(Math.min(words, this.overBy()) - start, LAST.shortest, LAST.calm);
  },

  /** When this step has to be over: at the next one, or so long before it that it has stood. */
  overBy() {
    const i = this.cues.length;
    const { steps, between, quiet, headStarts, shows } = this.lastRun ?? {};
    const stands = shows?.has(i) ? (this.pictureRest ?? STAND) : STAND;
    // what comes in the silence after the sentence sets out when its last word is over
    if (between?.has(i - 1) || quiet?.has(i)) return this.sentenceEnd + 0.1 - stands;
    if (this.cue.roomNext) return this.sentenceEnd;
    const next = steps?.get(i);
    const rests = next && (next.moves || steps.get(i - 1)?.moves);
    return this.cue.nextAt - (rests ? (headStarts?.get(i) ?? 0) + stands : 0);
  },
};

/**
 * One thing at a time: a cue waits until what is on its way is over, however late that makes it,
 * and at most LAST.wait longer for that to be seen.
 */
function startOf(film, cue, rest) {
  const { busy, step } = film;
  let start = cue.at;
  const missing = step.t + rest - cue.at;
  if (rest && missing > 0.02 && !cue.quiet) {
    start = Math.max(cue.at + Math.min(missing, LAST.wait), Math.min(step.t, cue.at + missing));
  }
  if (busy.until <= cue.at + 0.02) return start;
  const over = busy.until - cue.at;
  if (over > LATE) {
    const by = busy.cue
      ? `at "${busy.cue.word}" on line ${lineText(busy.cue.source)}`
      : `line ${lineText(lineOf(busy.site))}`;
    film.problem(
      `the change at "${cue.word}" begins ${over.toFixed(1)} s before ${busy.what} is over (${by})`,
      'give the second its own sentence: that waits until the first is over and was seen',
      cue.source,
      `waits ${cue.word}`,
    );
  }
  return Math.max(start, cue.at + over);
}

/** `free`: seconds before the word in which nothing else happens. */
function checkLanding(film, cue, free) {
  const late = cue.landsAt - cue.at;
  if (!(late > LAST.wait + 0.05)) return;
  const isShort = free < cue.landing.long;
  const why = isShort
    ? `only ${Math.max(free, 0).toFixed(1)} s are free before that word`
    : 'what it goes between comes only then';
  film.problem(
    `what is sent at "${cue.word}" with lands: true lands ${late.toFixed(1)} s after it: ${why}`,
    isShort
      ? 'move the change before it away, or put a few words between the two'
      : 'let that come at an earlier word',
    cue.source,
  );
}
