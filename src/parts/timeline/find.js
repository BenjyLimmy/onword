// What a name means for a mark, a focus or the camera: a row, a line, words, or a piece of one of them.

import { problem } from '../../part/index.js';
import { quote } from '../../problems.js';
import { wordsOf } from './row.js';

/** A name, [row, piece], or a list of names. */
export function findIn(timeline, key) {
  const { things } = timeline;
  if (!Array.isArray(key)) return things.get(key) ?? inside(timeline, key);
  const [first, second] = key;
  const isPair = key.length === 2 && things.has(first) && !things.has(second);
  if (isPair) return pieceOf(things.get(first), second);
  const found = key.map((one) => findIn(timeline, one));
  return found.every(Boolean) ? found : null;
}

const pieceOf = (node, key) => node.def.find?.call(node, key) ?? null;

/** Words that stand somewhere on it: of a bar, at an end, or over the rows. */
function inside(timeline, key) {
  const words = String(key);
  const all = timeline.kids.flatMap((kid) => [
    kid,
    ...kid.kids.map((one) => Object.assign(one, { row: kid })),
  ]);
  const found = all.filter((kid) => (wordsOf(kid) || kid.text) === words);
  if (found.length > 1 && found.every(({ row }) => row))
    problem(
      `${quote(words)} is on ${timeline.title} ${found.length} times`,
      `write ${found.map(({ row }) => `.at([${quote(row.key)}, ${quote(words)}])`).join(' or ')}`,
    );
  return found[0] ?? null;
}
