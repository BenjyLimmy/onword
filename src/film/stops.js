// Where a film stops on purpose: the card with which a part of it begins.

import { known, rig } from '../part/index.js';
import { lineOf, quote } from '../problems.js';
import { clamp } from '../time/index.js';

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
  /** A card with all parts of the film, on which this one is framed, and a rest; the mp4 has a chapter from here on. `found`: what the part comes to, which the next card shows. */
  beginPart(given, options = {}) {
    if (isInLine(this, 'part()')) return;
    const { found } = known(options, ['found'], 'part()');
    const title = String(given ?? '')
      .trim()
      .replace(OWN_NUMBER, '');
    if (!title) {
      this.problem('part() has no title', "write part('What does it cost?')");
      return;
    }
    const before = this.chapters.at(-1);
    const n = this.chapters.length + 1;
    if (n > MOST_PARTS) {
      this.problem(`this is part ${n} of the film`, `${MOST_PARTS} parts at most: make two films`);
      return;
    }
    if (this.lines.length) this.pause(BEFORE_CARD_S);
    const card = rig.card(n, title, { at: Math.max(1, n - 1) });
    this.show([card]);
    const { t, site: at } = this.pictures.at(-1);
    this.chapters.push({ t, title, found: found && String(found), line: lineOf(at) });
    this.still = false; // a film that begins with a card goes on from it as from any picture
    if (before) card.goOn(before.found ? readingOf(before.found) : 0);
    this.pause(readingOf(title));
    this.chapters.at(-1).until = this.lineFrom;
  },

  /** What the last part found is on no card. */
  tellUnseenFinding() {
    const last = this.chapters.at(-1);
    if (!last?.found) return;
    this.problem(
      `what part ${this.chapters.length} found is never seen: ${quote(last.found)}`,
      'the card of the next part shows it, and none comes: leave found out, and say it',
      last.line,
    );
  },

  /** Whether the film stops between two moments, for a new part of it. */
  stopsBetween(from, to) {
    const isIn = (t) => t > from - LEAVES_S && t < to;
    return this.chapters.some(({ t }) => isIn(t));
  },
};
