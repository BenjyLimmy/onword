// One thing after the other.

import { wayOfRing } from '../frame/index.js';
import { quote } from '../problems.js';
import { LAST } from '../time/index.js';

/** More things than this fill the words about them; fewer follow each other at the usual pace. */
const MANY = 8;

export const series = {
  /**
   * Runs fn for each thing, one shortly after the other,
   * in their order or in any (`order: 'scatter'`).
   */
  wave(things, fn, { order } = {}) {
    const start = this.t;
    const list = [...things];
    if (order !== undefined && order !== 'scatter') {
      this.problem(
        `order: ${quote(order)} is no order`,
        "leave it out, they come one after the other; 'scatter' takes them in any order",
      );
    }
    if (order === 'scatter') shuffle(list, `${this.title}${this.waveCount}`);
    this.waveCount++;
    const seconds = secondsOfWave(this, things, start);
    list.forEach((x, i) => {
      this.t = start + (list.length < 2 ? 0 : (seconds * i) / (list.length - 1));
      fn(x, i);
    });
    this.t = start;
  },

  /**
   * One after the other until the next cue: the mark goes
   * along, and `each(thing, n)` runs when it is there.
   */
  visit(node, things, each) {
    this.journey(node, 'long', (start, d) => {
      const { t, limit } = this;
      const step = d / Math.max(things.length, 1);
      const way = wayOfRing(step);
      // what counts along is over before the mark goes on
      this.visitPace = Math.max(step - way, step * 0.2) * 0.6;
      things.forEach((x, i) => {
        this.t = start + step * i;
        this.mark(x);
        const mark = this.marks.at(-1);
        if (mark?.target === x) mark.way = way;
        this.sound('count', this.t);
        this.t += way;
        this.limit = this.t + this.visitPace;
        each?.(x, i + 1);
      });
      Object.assign(this, { t, limit, visitPace: Infinity });
    });
  },
};

function secondsOfWave(film, things, start) {
  const n = things.length;
  if (film.still || n < 2 || !things.some((x) => film.onStage(x))) return 0;
  if (n > MANY) return Math.max(film.long(start) - LAST.state, LAST.state);
  return LAST.stagger * (n - 1);
}

/** Always the same order for the same seed. */
function shuffle(list, seed) {
  let hash = 2166136261;
  for (const letter of seed) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  for (let i = list.length - 1; i > 0; i--) {
    hash = (Math.imul(hash ^ (hash >>> 15), 2246822507) + i) | 0;
    const j = (hash >>> 0) % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
}
