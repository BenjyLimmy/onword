// Words that went elsewhere leave their place in a text empty: the others stay where they are.

import { rig, Swap, slot } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { colourRuns, fillAt } from './text-colours.js';

/** The colour of letters that keep their room and are not written. */
export const NOT_WRITTEN = false;

/** From t on these words are gone from what the prop of a part says now. */
export function takeWords(node, prop, words, t) {
  node.taken = (node.taken ?? []).filter((gap) => gap.film === rig.film);
  node.taken.push({ film: rig.film, prop, t, whole: node.tracks[prop].target(t), words });
}

/** The stretches of `src` whose words are gone now. */
export function gapsIn(node, prop, src) {
  return (node.taken ?? [])
    .filter((gap) => gap.prop === prop && gap.whole === src && gap.t <= clock.t)
    .map(({ words }) => {
      const from = src.indexOf(words);
      return { from, to: from + words.length, ink: NOT_WRITTEN };
    });
}

/** Rows of text at the places of their first letters, with an empty place where words are gone. */
export function writeWithGaps(pen, src, rows, gaps, style, ranges = []) {
  const all = [...ranges, ...gaps];
  for (const row of rows) {
    const line = src.slice(row.from, row.to);
    const colour = (k) => fillAt(all, row.from + k, style.fill ?? 'ink');
    for (const gap of gaps) {
      if (gap.from < row.from || gap.from >= row.to) continue;
      const before = pen.measure(src.slice(row.from, gap.from), style);
      const wide = pen.measure(src.slice(gap.from, Math.min(gap.to, row.to)), style);
      const high = style.size * 1.06;
      slot(pen, row.x + before - 3, row.y - high / 2, wide + 6, high, { radius: 8 });
    }
    pen.text(colourRuns(line, colour), row.x, row.y, { ...style, align: 'left' });
  }
}

/** Whether words are gone from what this prop says at this frame, before it says something else. */
export const hasGaps = (node, prop, now) =>
  !(now instanceof Swap) && typeof now === 'string' && gapsIn(node, prop, now).length > 0;
