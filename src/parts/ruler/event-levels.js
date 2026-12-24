// A row for the words of every event: over its stem, or as a
// flag beside it, so that no words lie on others or on a stem.
import { clamp } from '../../part/index.js';

const LEVELS = 5;
const MOST_TRIES = 20000;
const WORDS_GAP_PX = 24;
const STEM_GAP_PX = 10;

/** Where the words of a stem at x may begin, and what each place costs beside the cheapest. */
const startsOf = (x, words, room) => [
  { left: x - words / 2, cost: 0 },
  { left: x - 2, cost: 1 },
  { left: x - words + 2, cost: 1.2 },
  { left: clamp(x - words / 2, 0, Math.max(0, room - words)), cost: 0.8 },
  // for stems that stand on one place
  { left: x + 14, cost: 1.6 },
  { left: x - words - 14, cost: 1.8 },
];

/**
 * Whether two events { xs, words, shift, level }, with stems
 * at xs, keep clear of each other at each of n moments.
 */
function areClear(p, q, n) {
  const stemAt = ({ xs }, i) => xs[Math.min(i, xs.length - 1)];
  for (let i = 0; i < n; i++) {
    const pStem = stemAt(p, i);
    const qStem = stemAt(q, i);
    const pLeft = pStem + p.shift;
    const qLeft = qStem + q.shift;
    if (p.level === q.level) {
      const overlap =
        pLeft <= qLeft + q.words + WORDS_GAP_PX && qLeft <= pLeft + p.words + WORDS_GAP_PX;
      if (overlap) return false;
      continue;
    }
    // the stem of the higher one passes the words of the lower one
    const [stem, left, words] =
      p.level < q.level ? [qStem, pLeft, p.words] : [pStem, qLeft, q.words];
    if (stem >= left - STEM_GAP_PX && stem <= left + words + STEM_GAP_PX) return false;
  }
  return true;
}

/**
 * For events { xs, w } on a ruler `room` px wide: { level, shift
 * } of each, shift from its stem to where its words begin.
 */
export function levelsOf(events, room) {
  const moments = Math.max(1, ...events.map(({ xs }) => xs.length));
  const order = events.map((_, i) => i).sort((a, b) => events[a].xs[0] - events[b].xs[0] || a - b);
  let best = { cost: Infinity, placed: [] };
  let tries = 0;

  const place = (i, cost, placed) => {
    if (cost >= best.cost || tries > MOST_TRIES) return;
    tries++;
    if (i === order.length) {
      best = { cost, placed };
      return;
    }
    const { xs, w: words } = events[order[i]];
    const [x] = xs;
    for (let level = 0; level < LEVELS; level++) {
      for (const start of startsOf(x, words, room)) {
        const { left } = start;
        const next = { xs, words, shift: left - x, level };
        if (!placed.every((other) => areClear(next, other, moments))) continue;
        const outside = Math.max(0, -40 - left, left + words - room - 40);
        place(i + 1, cost + level * 3 + start.cost + outside, [...placed, next]);
      }
    }
  };
  place(0, 0, []);

  const places = [];
  order.forEach((nth, i) => {
    const { level, shift } = best.placed[i] ?? { level: i % 4, shift: -events[nth].w / 2 };
    places[nth] = { level, shift };
  });
  return places;
}
