// Where a film stops on purpose: time to think, a result that is needed longer, and the card with which a part of it begins.

import { known, rig } from '../part/index.js';
import { lineOf, quote } from '../problems.js';
import { clamp } from '../time/index.js';

/** From so many seconds on a rest is one in which the viewer thinks, and what comes after it may show again what was there. */
export const LONG_REST_S = 3;
/** After the last word, before the card comes. */
const BEFORE_CARD_S = 0.6;
const READ_WORD_S = 0.22;
/** The time to read some words, and to take them in. */
const readingOf = (words) => clamp(0.8 + READ_WORD_S * words.split(/\s+/).length, 1.2, 2.6);
/** What a card replaces is gone so long after it at the latest. */
const LEAVES_S = 0.6;
const MOST_PARTS = 9;
/** '2. What does it cost?': the card has the number already. */
const OWN_NUMBER = /^\d+\s*[.:)]\s+/;

/** What stops a film stands between the lines. */
function isInLine(film, verb) {
  if (!film.cue) return false;
  film.problem(`${verb} is inside a sentence`, 'write it between two lines, without say');
  return true;
}

export const stops = {
  /** Nobody speaks, the picture stands, and a sign shows how much of the time is left. */
  think(seconds = 5, at = undefined) {
    if (isInLine(this, 'think()')) return;
    if (!(seconds >= LONG_REST_S)) {
      this.problem(
        `think() takes ${LONG_REST_S} s or more, not ${quote(seconds)}`,
        'write think(5); a short rest is pause(2)',
      );
      return;
    }
    this.pause(seconds, at);
    this.rests.at(-1).isToThink = true;
  },

  /** What is there now stands so long before anything changes, counted from when all of it stands. What is said meanwhile counts too: only what is missing is added. */
  stand(seconds = 3, at = undefined) {
    if (isInLine(this, 'rest()')) return;
    if (!(seconds > 0)) {
      this.problem(`rest() takes seconds, not ${quote(seconds)}`, 'write rest(3)', at);
      return;
    }
    const from = this.standsFrom();
    const until = from + seconds;
    this.rests.push({ from, until, site: at, isToStand: true });
    this.t = Math.max(this.t, until);
    const before = this.lines.at(-1);
    if (before) before.isRested = true;
  },

  /** When everything that was written so far stands. */
  standsFrom() {
    return Math.max(this.settled, this.step.t);
  },

  /** From when on a new picture may take the place of this one, where the film says how long each stands. */
  goesFrom() {
    return this.pictureRest ? this.standsFrom() + this.pictureRest : 0;
  },

  /** Until when the picture stays as it is, by the last think() or rest() before t: nothing of what comes next may begin before that. */
  stillUntil(t = Infinity) {
    const still = this.rests.filter((one) => (one.isToThink || one.isToStand) && one.from < t);
    return Math.max(0, ...still.map(({ until }) => until));
  },

  /** A card with all parts of the film, on which this one is framed, and a rest; the mp4 has a chapter from here on. `found`: what the part comes to, which the next card shows. `list: false`: the card has this part alone; `number: false`: it has no number. */
  beginPart(given, options = {}) {
    if (isInLine(this, 'part()')) return;
    const takes = ['found', 'list', 'number'];
    const { found, list = true, number = true } = known(options, takes, 'part()');
    const title = String(given ?? '')
      .trim()
      .replace(OWN_NUMBER, '');
    if (!title) {
      this.problem('part() has no title', "write part('What does it cost?')");
      return;
    }
    const before = this.chapters.at(-1);
    const n = this.chapters.length + 1;
    const isListed = list !== false;
    const isNumbered = number !== false;
    if (n > MOST_PARTS && (isListed || this.chapters.some((one) => one.isListed))) {
      this.problem(
        `this is part ${n} of the film, and the list on a card has room for ${MOST_PARTS}`,
        "make two films, or give each part { list: false }: part('What does it cost?', { list: false })",
      );
      return;
    }
    if (this.lines.length) this.pause(BEFORE_CARD_S);
    const card = rig.card(n, title, {
      at: Math.max(1, n - 1),
      list: isListed,
      number: isNumbered,
    });
    this.show([card]);
    const { t, site: at } = this.pictures.at(-1);
    this.chapters.push({
      t,
      title,
      found: found && String(found),
      line: lineOf(at),
      isListed,
      isNumbered,
    });
    this.still = false; // a film that begins with a card goes on from it as from any picture
    if (before && (isListed || before.found)) card.goOn(before.found ? readingOf(before.found) : 0);
    this.pause(readingOf(title));
    this.chapters.at(-1).until = this.lineFrom;
  },

  /** Whether the film stops between two moments: for a part of it, or for a long rest. */
  stopsBetween(from, to) {
    const isIn = (t) => t > from - LEAVES_S && t < to;
    const isLong = (rest) => !rest.isToStand && rest.until - rest.from > LONG_REST_S - 0.01;
    return (
      this.chapters.some(({ t }) => isIn(t)) ||
      this.rests.some((rest) => isLong(rest) && isIn((rest.from + rest.until) / 2))
    );
  },
};
