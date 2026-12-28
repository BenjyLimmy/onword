// Words that are cut by the edge of the box or the bar they stand in, while nothing moves: a letter or two of them is left, and nobody can read what they are.
import { lineOf, short } from '../problems.js';
import { hasLetters, itemsOf } from './drawn-items.js';
import { lookedAt } from './moments.js';

const APART_S = 0.4; // what is in one place at two moments so far apart stands still
const SHOWN = [0.05, 0.9]; // of its width or its height
const MOST = 5; // words that are told

/** How much of an item its window shows. */
const shownOf = ({ x0, y0, x1, y1, whole: [X0, Y0, X1, Y1] }) =>
  Math.min((x1 - x0) / (X1 - X0 || 1), (y1 - y0) / (Y1 - Y0 || 1));

/** The words that are cut at t: { name, node, text, x0, x1 }[]. */
function cutAt(film, t) {
  return film.seen(t).flatMap((entry) => {
    const { node, op, alpha } = entry;
    if (!op || alpha < 0.5 || film.moving(node, t)) return [];
    return itemsOf({ ...entry, window: null })
      .filter((item) => item.kind === 'text' && item.alpha >= 0.5 && hasLetters(item.text))
      .filter((item) => shownOf(item) > SHOWN[0] && shownOf(item) < SHOWN[1])
      .map(({ text, x0, x1 }) => ({ name: `${node.id} ${text}`, node, text, x0, x1 }));
  });
}

const isSamePlace = (a, b) =>
  a.name === b.name && Math.abs(a.x0 - b.x0) < 1 && Math.abs(a.x1 - b.x1) < 1;

/** One note with all of them, each where it is seen first. */
export function cutByWindow(film) {
  const found = new Map();
  for (const t of [...new Set(lookedAt(film))].sort((a, b) => a - b)) {
    const now = cutAt(film, t);
    if (!now.length) continue;
    const other = cutAt(film, t + APART_S < film.duration ? t + APART_S : t - APART_S);
    for (const one of now) {
      const stands = other.some((word) => isSamePlace(one, word));
      if (stands && !found.has(one.name)) found.set(one.name, { ...one, t });
    }
  }
  const all = [...found.values()];
  if (!all.length) return [];
  const each = all.slice(0, MOST).map(({ text, t }) => `"${short(text)}" at ${t.toFixed(1)} s`);
  const more = all.length > MOST ? ` and ${all.length - MOST} more` : '';
  const text = `cut by the edge of what they stand in, while nothing moves: ${each.join(', ')}${more}. Write a word only where it has room, as pen.measure(text, { size }) tells, or beside it`;
  return [{ line: lineOf(all[0].node.site), t: all[0].t, text }];
}
