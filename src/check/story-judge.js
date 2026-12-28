// What is wrong with the storyboard: a picture that stands still, and a sentence about one thing while another is pointed at.
import { bare } from '../problems.js';
import { commonOf } from './drawn-items.js';
import { goingOnIn } from './flows.js';
import { repairIdea } from './repair-ideas.js';
import {
  bareWord,
  hasName,
  isAlike,
  isLittle,
  namedParts,
  partsAt,
  textsOf,
  wordsOf,
} from './spoken-names.js';
import { aimOf, story } from './story.js';
import { hadPlaceIn, isInside } from './where.js';

function reportStill(film, { speech, limit, rows, words, from, to }) {
  const isEmpty = (row) => !row.lasting.length && !row.moving.length;
  const row = rows.findLast(isEmpty) ?? rows.at(-1);
  const first = words[0] ?? rows[0].words[0];
  const last = words.at(-1) ?? rows.at(-1).words.at(-1);
  const later = words.filter((w) => w.start > from + 1);
  const [{ n }, { n: end }] = [rows[0], rows.at(-1)];
  const where = rows.length > 1 ? `sentences ${n} to ${end}` : `sentence ${n}`;
  const flowing = goingOnIn(film, from, to).map((node) => bare(node, film, from));
  const what = flowing.length
    ? `nothing changes but what goes on by itself in ${flowing.slice(0, 2).join(' and ')},`
    : 'the picture stands still';
  film.problem(
    `${what} for ${speech.toFixed(1)} s of speech, from "${bareWord(first)}" to "${bareWord(last)}" (${where}); ${limit} s is the most`,
    `${repairIdea(film, later.length ? later : words, first.start)}. If it says why, ring what it is about: x.mark()`,
    row.line.line,
    `still ${n}`,
  );
}

function boxOf(film, node) {
  const { x, y, w, h, k } = film.extent(node);
  return { x0: x, y0: y, x1: x + w * k, y1: y + h * k };
}

/** Whether an aim lies on a part, or is the bar under the name of its stretch, or in the table whose column has that name. */
function liesOn(film, aim, part) {
  if (part.head && aim.whole === part.whole) return true;
  const [a, b] = [boxOf(film, aim), boxOf(film, part)];
  const [w, h] = commonOf(a, b);
  if (w > 0 && h > 0) return true;
  const isUnder = a.x0 >= b.x0 - 2 && a.x1 <= b.x1 + 2 && b.x1 - b.x0 > 1.5 * (a.x1 - a.x0);
  return aim.whole === part.whole && isUnder;
}

/** A sentence that names a thing in the picture while only another one is pointed at. */
function reportOtherAim(film, row) {
  if (!row.pointers.length || row.events.length || row.running) return;
  const t = (row.start + row.end) / 2;
  const spoken = wordsOf(row.text);
  const parts = partsAt(film, t);
  const named = namedParts(film, spoken, parts, t);
  if (!named.size) return;

  const aims = row.pointers.flatMap(({ things }) => things.flatMap((x) => x.nodes ?? [x]));
  const textsIn = (node) => textsOf(film, node, t);
  const carriesName = (aim, name) =>
    parts.some(
      (part) =>
        (isInside(part, aim) || hadPlaceIn(part, aim, t)) &&
        textsIn(part).some((text) => hasName(wordsOf(text), wordsOf(name))),
    );
  const isAimedAt = (part, name) =>
    aims.some(
      (aim) =>
        film.at(t, () => liesOn(film, aim, part)) ||
        isInside(aim, part) ||
        isInside(part, aim) ||
        aim.ends?.some((end) => isInside(end, part) || isInside(part, end)) ||
        carriesName(aim, name),
    );
  if ([...named].some(([name, own]) => own.some((part) => isAimedAt(part, name)))) return;

  const about = aims
    .flatMap((aim) => [aim, ...parts.filter((part) => isInside(part, aim))])
    .flatMap(textsIn)
    .flatMap(wordsOf)
    .filter((word) => !isLittle(word));
  if (about.some((word) => spoken.some((other) => isAlike(other, word)))) return;
  const [other] = [...named.values()].at(-1);
  film.problem(
    `sentence ${row.n} speaks of ${bare(other, film, t)} while only ${aimOf(film, row.pointers.at(-1))} is pointed at`,
    'let something happen to it at its word, or point at it there',
    row.line.line,
    `beside ${row.n}`,
  );
}

export function judge(film) {
  const rows = story(film);
  for (const stretch of rows.still) if (stretch.over) reportStill(film, stretch);
  for (const row of rows) if (row.who === 'narrator') reportOtherAim(film, row);
}
