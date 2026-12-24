// What one run of the film's body tells the next one, so that things can set out before their word.

import { seconds } from '../stage/index.js';
import { LAST, TRAVEL } from '../time/index.js';
import { FAR_PX } from './journeys.js';
import { isNamed, names, wordsSaid } from './names.js';

export const lookAhead = {
  /**
   * Seconds before its word at which a rearrangement sets out. Until headStarts are known, it
   * writes down what leaves with it.
   */
  early(cue, leaving) {
    if (!cue || cue.went) return 0;
    if (!this.lastRun?.headStarts) {
      cue.leaving ??= new Set();
      for (const n of leaving) cue.leaving.add(n);
    }
    return cue.ahead - cue.before;
  },

  /**
   * When the new states are seen that the same function gave to what stands there: a new thing
   * comes after them, the cause before what follows from it.
   */
  turned({ cue, from }) {
    const isBefore = ({ node, t }) => t < from + 0.1 && !(node.gone >= t);
    return Math.max(0, ...(cue?.turns ?? []).filter(isBefore).map(({ seen }) => seen));
  },

  /**
   * By the number of a cue: how much earlier its rearrangement has to begin so that the first new
   * thing is there at the word.
   * Known once everything has its place.
   */
  headStarts() {
    const starts = new Map();
    for (const { cue, from, event, held, went } of this.entrances) {
      if (!cue || cue.quiet || held || went) continue;
      const i = this.cues.indexOf(cue);
      const late = Math.min(starts.get(i) ?? LAST.ahead, event.t - cue.at);
      starts.set(i, this.turned({ cue, from }) ? 0 : late);
    }
    for (const [i, late] of starts) {
      const start = headStartOf(this, this.cues[i], late);
      if (start < 0.06) starts.delete(i);
      else starts.set(i, start);
    }
    return starts;
  },

  /**
   * By the number of a cue that sends something with lands: true: the seconds until it lands, those
   * of each way, and what it is sent on.
   */
  landings() {
    const landings = new Map();
    this.cues.forEach(({ t, landsAt, ways, on }, i) => {
      if (landsAt) landings.set(i, { long: landsAt - t, ways, on });
    });
    return landings;
  },

  /** What the next run of the body has to know of this one. `before`: what this one knew. */
  forNextRun(before) {
    const { long, far, ways } = measureWays(this, before);
    const cueNumbers = new Map(this.cues.map((cue, i) => [cue, i]));
    const shown = this.pictures.filter((p) => p.cue && !p.went);
    return {
      long,
      far,
      ways,
      quiet: quietPictures(this),
      steps: stepsOf(this, far, cueNumbers),
      unseen: this.unseenChanges(before?.unseen),
      between: betweenLines(this),
      apart: this.apart,
      detours: new Map([...(this.lastRun?.detours ?? []), ...this.detours]), // what got its room asks no more
      shows: new Set(shown.map((p) => cueNumbers.get(p.cue))),
    };
  },
};

/**
 * What leaves stays while it is spoken of, before the word or
 * after it, and hardly goes before the sentence before is over.
 */
function headStartOf(film, cue, late) {
  const { t, said, opens } = cue;
  const leaving = [...(cue.leaving ?? [])].filter(
    (n) => film.at(cue.settled + 0.6, () => film.presence(n)) < 0.5,
  );
  const isSpokenOf = (from, to) => {
    const words = wordsSaid(film, from + 0.02, to - 0.02);
    return words && leaving.some((n) => names(n).some((name) => isNamed(name, words)));
  };
  if (cue.shrinks || (leaving.length && isSpokenOf(t, cue.limit))) return 0;
  if (leaving.length && (opens || isSpokenOf(t - late, said + 0.02))) {
    return Math.min(late, t - said + (opens ? LAST.lead : 0));
  }
  return late;
}

/**
 * By the key of each way. `far`: the px it would be at its highest speed all the time.
 * `ways`: the same, with less for a mark, which may go faster than words. `long`: the seconds it
 * needs, when it got less.
 */
function measureWays(film, before) {
  const long = new Map();
  const far = new Map();
  const ways = new Map();
  for (const { key, kind, least, t, d, fast } of film.ways) {
    const px = before?.ways.get(key) ?? fast(t, d) * d;
    ways.set(key, px);
    far.set(key, kind === 'value' ? (px * TRAVEL.mark) / TRAVEL.speed : px);
    const need = seconds(px);
    if (need > least * 1.04) long.set(key, need);
  }
  return { long, far, ways };
}

/**
 * The new pictures that come in the silence before their
 * sentence: seconds until they stand, by the number of their cue.
 */
function quietPictures(film) {
  const quiet = new Map();
  for (const picture of film.pictures) {
    const { cue, t } = picture;
    if (!cue?.opening || picture.went || t <= 0) continue;
    if (film.pictures.some((other) => other !== picture && other.cue === cue)) continue;
    if (isStillSpokenOf(picture)) continue;
    const entrances = film.entrances.filter((e) => e.t === t && e.cue === cue);
    const moves = picture.stay.length ? picture.d : LAST.swap;
    const enters = entrances.map(({ event }) => event.t + event.d - t);
    quiet.set(film.cues.indexOf(cue), Math.max(moves, ...enters));
  }
  return quiet;
}

/**
 * Whether the sentence, up to the word of the cue,
 * names something that leaves with the old picture.
 */
function isStillSpokenOf({ cue, left }) {
  const { line, word } = cue.opening;
  const words = line.words.slice(word).filter((w) => w.start < cue.at + 0.1);
  const said = words.map((w) => w.text).join(' ');
  const leaving = [...(cue.leaving ?? []), ...left];
  return !!said && leaving.some((n) => names(n).some((name) => isNamed(name, said)));
}

/** The numbers of the cues after which something happens before the next line begins. */
function betweenLines(film) {
  const own = film.events.filter(
    ({ cue, t, kind, isUnseen }) => !cue && t > 0 && kind !== 'flow' && !isUnseen,
  );
  return new Set(own.map(({ t }) => film.cues.findLastIndex((cue) => cue.t <= t)));
}

/**
 * By the number of a cue: whether something goes somewhere
 * in it, and the seconds until all of it is over.
 */
function stepsOf(film, far, cueNumbers) {
  const steps = new Map();
  for (const { cue, kind, t, d, passing, after, isUnseen } of film.events) {
    if (!cue || isUnseen || ['mark', 'focus', 'camera'].includes(kind)) continue;
    const i = cueNumbers.get(cue);
    if (!steps.has(i)) steps.set(i, { moves: false });
    const step = steps.get(i);
    step.moves ||= kind === 'journey' || kind === 'show';
    if (!passing && !after) step.long = Math.max(step.long ?? 0, t + d - cue.t);
  }
  for (const { cue, key } of film.ways) {
    const step = steps.get(cueNumbers.get(cue));
    if (step && far.get(key) > FAR_PX) step.moves = true;
  }
  return steps;
}
