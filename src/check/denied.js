// A word behind "not" that has the colour of its meaning all the same: what is not sent then looks sent.
import { lineOf, short } from '../problems.js';
import { itemsOf } from './drawn-items.js';
import { lookedAt } from './moments.js';

const NOT = /(?:^|[^\p{L}\p{N}_])(not|no)\s*$/iu;

/** Whether b goes on where a ends, in the same row. */
const goesOn = (a, b) =>
  Math.abs(a.y1 - b.y1) < 1 && Math.abs(b.x0 - a.x1) < b.size * 0.5 && a.size === b.size;

/** The coloured words of one thing behind "not" or "no": [the denying word, the word][]. */
function deniedIn(film, entry) {
  const texts = itemsOf(entry).filter(({ kind, alpha }) => kind === 'text' && alpha > 0.5);
  return texts.flatMap((item, i) => {
    const before = texts[i - 1];
    const word = item.text.trim();
    if (!before || item.fill !== `${film.tints.get(word)}.ink` || !goesOn(before, item)) return [];
    const not = NOT.exec(before.text)?.[1];
    return not ? [[not, word]] : [];
  });
}

/** Each such pair of words once, where it is seen first. */
export function deniedColours(film) {
  if (!film.tints.size) return [];
  const told = new Map();
  for (const t of [...new Set(lookedAt(film))].sort((a, b) => a - b)) {
    for (const entry of film.seen(t)) {
      for (const [not, word] of deniedIn(film, entry)) {
        const both = `${not} ${word}`;
        if (told.has(both)) continue;
        const text = `"${short(both)}" has "${word}" in the colour of that word: write the words together into colours too, with a colour of their own, such as open: ['red', '${both}']`;
        told.set(both, { line: lineOf(entry.node.site), t, text });
      }
    }
  }
  return [...told.values()];
}
