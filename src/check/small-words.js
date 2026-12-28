// The smallest words of each picture, where somebody with a phone in their hand has trouble with them. What is below SMALLEST_PX refuses the film: size.js.
import { called, lineOf, short } from '../problems.js';
import { isDrawing } from './drawing-repairs.js';
import { hasLetters, itemsOf } from './drawn-items.js';
import { lookedAt } from './moments.js';
import { standStill } from './size.js';
import { isGoingIn, isGrowing, isInMessage, partOnStage, seatOf } from './where.js';

/** Read without trouble in a picture that is 390 px wide. */
const EASY_PX = 52;
/** The words of a drawing have the size that its author wrote. Below this they are 9 px high in such a picture, or less. */
const DRAWN_PX = 44;
/** Parts write no words smaller than this by themselves: below it, something made the part smaller. */
const PART_PX = 40;

const limitOf = (node) => (isDrawing(node) ? DRAWN_PX : PART_PX) - 0.5;

/** The words that stand at t and are to be read: { node, part, text, size, t }[]. */
function wordsAt(film, t) {
  return film.seen(t).flatMap((entry) => {
    const { node, op, alpha } = entry;
    if (alpha < 0.5 || !op || node.def.layout || isInMessage(node, t)) return [];
    if (film.moving(node, t) || isGoingIn(film, node, t) || isGrowing(node, t)) return [];
    const part = partOnStage(node, t);
    return itemsOf(entry)
      .filter((item) => item.kind === 'text' && item.alpha >= 0.5 && hasLetters(item.text))
      .filter((item) => !isDrawing(node) || standStill(film, node, t, [item]))
      .map(({ text, size }) => ({ node, part, text, size, t }));
  });
}

const keyOf = ({ part, text }) => `${part.id} ${text}`;

function mendOf(film, { node, t }) {
  if (isDrawing(node)) {
    const { k } = film.at(t, () => film.place(node));
    return `write them with size: ${Math.ceil(EASY_PX / Math.max(k, 0.01))}, or let the camera go there once with zoom()`;
  }
  if (seatOf(node, t)) return 'write their place in the drawing larger, or go there with zoom()';
  return 'write fewer or shorter words beside each other, take something out of the picture, or go there with zoom()';
}

/** One remark for a picture, about its smallest words. What the camera makes large once was read then, and what an earlier picture had is told once. */
export function smallestWords(film) {
  const seen = [...new Set(lookedAt(film))].sort((a, b) => a - b).flatMap((t) => wordsAt(film, t));
  const read = new Set(seen.filter((word) => word.size >= limitOf(word.node)).map(keyOf));
  const small = seen.filter((word) => !read.has(keyOf(word)));
  const told = new Set();
  return film.pictures.flatMap((picture, i) => {
    const until = film.pictures[i + 1]?.t ?? Infinity;
    const own = small.filter(({ t }) => t >= picture.t && t < until);
    const fresh = own.filter((word) => !told.has(keyOf(word)));
    for (const word of own) told.add(keyOf(word));
    if (!fresh.length) return [];
    const least = fresh.reduce((a, b) => (b.size < a.size - 0.5 ? b : a));
    const others = new Set(fresh.map(keyOf)).size - 1;
    const more = others ? ` (${others} more ${others > 1 ? 'are' : 'is'} hardly larger)` : '';
    return {
      line: lineOf(least.part.site) || lineOf(picture.site),
      t: least.t,
      text: `"${short(least.text)}" in ${called(least.part, film)} is ${Math.round(least.size)} px high, the smallest of this picture${more}. On a phone that is hard to read, ${EASY_PX} px are easy: ${mendOf(film, least)}`,
    };
  });
}
