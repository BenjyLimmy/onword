// The captions: every sentence of the subtitles, in at most two lines. A longer one becomes several
// captions, cut where a reader would pause anyway.

import { breakCosts, repeatedPairs } from './line-breaks.js';
import { sentencesOf } from './subtitles.js';

// These are in one measure with what a break costs.
const LONE_WORD_COST = 100;
/** For each caption: a sentence that fits is one, unless its second line would begin at a bad place. */
const PIECE_COST = 8;
const UNEVEN_COST = 12;
/** A caption stays until the next one when that comes so soon, or else a little after its last word. */
const BRIDGED_S = 1.5;
const LINGER_S = 1;

/** One caption of the words from `from` to `to`: where its second line begins, and what that costs. */
function inLines({ widthOf, most, costs }, from, to) {
  const whole = widthOf(from, to);
  if (whole <= most || to - from === 1) return { cost: 0, breaks: [] };
  let best = null;
  for (let at = from + 1; at < to; at++) {
    const [first, second] = [widthOf(from, at) / most, widthOf(at, to) / most];
    if (first > 1 || second > 1) continue;
    const cost = costs[at] + (at - from === 1 || to - at === 1 ? LONE_WORD_COST : 0);
    const uneven = UNEVEN_COST * (first ** 2 + second ** 2);
    if (!best || cost + uneven < best.cost + best.uneven) best = { cost, uneven, breaks: [at] };
  }
  return best;
}

/** The captions of one sentence, as [from, to, breaks] in words. */
function cut(sentence) {
  const { count, most, widthOf, costs } = sentence;
  /** The best way to say the first n words, for each n. */
  const best = [{ cost: 0, pieces: [] }];
  for (let to = 1; to <= count; to++) {
    best[to] = { cost: Infinity };
    for (let from = 0; from < to; from++) {
      const lines = inLines(sentence, from, to);
      if (!lines) continue;
      const lone = to - from === 1 && count > 1 ? LONE_WORD_COST : 0;
      const fullness = widthOf(from, to) / (2 * most);
      const own = PIECE_COST + lone + UNEVEN_COST * fullness ** 2;
      const cost = best[from].cost + costs[from] + own + lines.cost;
      if (cost < best[to].cost) {
        best[to] = { cost, pieces: [...best[from].pieces, [from, to, lines.breaks]] };
      }
    }
  }
  return best[count].pieces;
}

function captionsOf(words, who, { names, widthOf, most }) {
  const textOf = (from, to) =>
    words
      .slice(from, to)
      .map(({ text }) => text)
      .join(' ');
  const sentence = {
    count: words.length,
    most,
    widthOf: (from, to) => widthOf(textOf(from, to)),
    costs: breakCosts(words, names),
  };
  return cut(sentence).map(([from, to, breaks]) => ({
    who,
    from: words[from].start,
    to: words[to - 1].end,
    lines: [from, ...breaks].map((begin, i) => textOf(begin, breaks[i] ?? to)),
  }));
}

/**
 * @param {{ who: string, words: { text: string, start: number, end: number }[] }[]} lines
 * @param {{ names?: string[], widthOf: (text: string) => number, most: number }} how
 *   names: of the things in the film; most: how wide a line may be
 * @returns {{ who: string, from: number, to: number, lines: string[] }[]}
 */
export function captions(lines, { names = [], widthOf, most }) {
  const how = { names: [...names, ...repeatedPairs(lines)], widthOf, most };
  const all = lines.flatMap(({ who, words }) =>
    sentencesOf(words).flatMap((sentence) => captionsOf(sentence, who, how)),
  );
  return all.map((caption, i) => {
    const next = all[i + 1]?.from ?? Infinity;
    return { ...caption, to: next - caption.to <= BRIDGED_S ? next : caption.to + LINGER_S };
  });
}
