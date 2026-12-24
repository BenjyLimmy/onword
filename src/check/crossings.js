// Two things that pass over each other while a picture is rearranged.
import { called } from '../problems.js';
import { commonOf, hasLetters, isSolid, itemsOf } from './drawn-items.js';
import { standsIn } from './where.js';
import { atTime } from './wording.js';

const GLANCE_S = 0.35; // words that cannot be read for longer are told of

/** Whether an item makes the word under or over it hard to read. */
function hides(item, word) {
  if (item.kind !== 'text' && (!isSolid(item) || item.node.def.layout)) return false;
  const [w, h] = commonOf(item, word);
  return w > 8 && h > 0.3 * (word.y1 - word.y0);
}

/** The words of either that the other one hides, each with the times of it. */
function hiddenWords(film, { who, over, times }) {
  const words = new Map();
  for (const t of times) {
    const seen = film
      .drawn(t)
      .filter(({ op, alpha }) => op && alpha > 0.4)
      .flatMap((entry) =>
        itemsOf(entry)
          .filter((item) => item.alpha > 0.4)
          .map((item) => ({ ...item, node: entry.node })),
      );
    const itemsIn = (part) =>
      seen.filter(({ node }) => (part.def.layout ? node === part : standsIn(node, part, t)));
    const [mine, others] = [itemsIn(who), itemsIn(over)];
    const hidden = (own, other) =>
      own.filter(
        (word) =>
          word.kind === 'text' && hasLetters(word.text) && other.some((item) => hides(item, word)),
      );
    for (const word of [...hidden(mine, others), ...hidden(others, mine)]) {
      const key = `${word.node.id}|${word.text}`;
      const before = words.get(key)?.times ?? [];
      words.set(key, { text: word.text, times: [...new Set([...before, t])] });
    }
  }
  return [...words.values()];
}

/** What was left when the ways of a rearrangement were chosen: one thing passes over the words or the title of another for longer than a glance. */
export function reportCrossings(film) {
  for (const crossing of film.crossings) {
    const { who, over, times } = crossing;
    const step = times.length > 1 ? (times.at(-1) - times[0]) / (times.length - 1) : 0;
    const [worst] = hiddenWords(film, crossing).sort((a, b) => b.times.length - a.times.length);
    const hidden = (worst?.times.length ?? 0) * step;
    if (hidden < GLANCE_S) continue;
    const [t] = worst.times;
    const cue = film.cues.findLast((c) => c.from <= t + 0.01);
    film.problem(
      `${called(who, film, t)} and ${called(over, film, t)} pass over each other ${atTime(t)} while the picture is rearranged: "${worst.text}" cannot be read for ${hidden.toFixed(1)} s`,
      'give them places in the next picture so that neither has to pass the other, in the order in which they stand now',
      cue?.source ?? who.site,
      `crossing ${who.id} ${over.id}`,
    );
  }
}
