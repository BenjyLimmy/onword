// Parts and words that lie on each other at one moment.
import { called, lineOf } from '../problems.js';
import { isDrawing } from './drawing-repairs.js';
import { commonOf, isSolid, itemsOf, shareIn } from './drawn-items.js';
import { standStill } from './size.js';
import { touches } from './touch.js';
import {
  areInOneOver,
  areLaidOver,
  isGrowing,
  isLaid,
  partOnStage,
  seatOf,
  standsIn,
} from './where.js';
import { atTime } from './wording.js';

const PARTS_PX = 8;
const WORD_PX = 6;

const pair = (a, b) => `${a.id} ${b.id}`;

function reportWordOver(film, word, [part, box], t) {
  const { node, text } = word;
  const [w, h] = commonOf(box, word);
  const isOwn = part.def.scene || node.ends?.some((end) => standsIn(end, part, t)) || node.crowded;
  if (w <= WORD_PX || h <= WORD_PX || isOwn) return;
  film.problem(
    `"${text}" on ${called(node, film)} lies over ${called(part, film)} ${atTime(t)}`,
    'change the order of the parts so that the link does not pass it',
    node.site,
    `word ${text} ${part.id}`,
  );
}

/**
 * Parts on each other, and the words of links and messages on parts.
 * @param parts [part, box][]
 * @returns {Set<string>} the pairs of parts that are told of, both ways round
 */
export function reportOverlaps(film, parts, looseWords, t) {
  const told = new Set();
  for (const [i, part] of parts.entries()) {
    const [a, box] = part;
    for (const [b, other] of parts.slice(i + 1)) {
      const [w, h] = commonOf(box, other);
      if (w <= PARTS_PX || h <= PARTS_PX || areInOneOver(a, b, t)) continue;
      told.add(pair(a, b)).add(pair(b, a));
      film.problem(
        `${called(a, film)} and ${called(b, film)} overlap by ${Math.round(Math.min(w, h))} px ${atTime(t)}`,
        seatOf(a, t) && seatOf(b, t)
          ? 'write their places in the drawing further apart, or as smaller boxes [x, y, w, h]: a part is made as small as its box'
          : 'put them side by side in a row or col, or remove one',
        b.site,
        `overlap ${pair(a, b)}`,
      );
    }
    for (const word of looseWords) reportWordOver(film, word, part, t);
  }
  return told;
}

const areaOf = ({ x0, y0, x1, y1 }) => (x1 - x0) * (y1 - y0);

/** Whether two texts lie on each other so far that they cannot be read. */
function collide(film, a, b, t) {
  const [w, h] = commonOf(a, b);
  if (w <= 4) return false;
  const isOneDrawing = a.node === b.node && a.node.def.name === 'custom';
  if (h > 12 && w * h > Math.min(areaOf(a), areaOf(b)) * 0.25) {
    return !isPassing(film, a, b, t);
  }
  // nobody else has looked at a drawing of the film's own: there a letter that touches is enough
  return isOneDrawing && h > 0.3 * Math.min(a.size, b.size) && standStill(film, a.node, t, [a, b]);
}

const PASSING_S = 0.8;

/** Whether one of two words, moved by a drawing of the film's own, only passes the other. */
function isPassing(film, a, b, t) {
  const own = [a, b].filter(({ node }) => node.def.name === 'custom');
  if (own.every((word) => standStill(film, word.node, t, [word]))) return false;
  const areTogether = (time) => {
    const drawn = film.drawn(time);
    const [one, other] = [a, b].map(({ node, text }) =>
      drawn
        .filter((entry) => entry.node === node)
        .flatMap(itemsOf)
        .find((item) => item.kind === 'text' && item.text === text && item.alpha >= 0.5),
    );
    return !!one && !!other && Math.min(...commonOf(one, other)) > 4;
  };
  return !areTogether(t - PASSING_S / 2) || !areTogether(t + PASSING_S / 2);
}

/** Whether a drawing of the film's own puts a shape between two texts, so that nothing of the lower one is seen where the upper one lies. */
function isHidden(a, b, between) {
  const shared = {
    x0: Math.max(a.x0, b.x0),
    y0: Math.max(a.y0, b.y0),
    x1: Math.min(a.x1, b.x1),
    y1: Math.min(a.y1, b.y1),
  };
  return between.some(
    (item) => item.node.def.name === 'custom' && isSolid(item) && shareIn(item, shared) > 0.9,
  );
}

/** A focused piece is written over its quiet self, and a stretch over what it is a part of. */
const mayMeet = (film, a, b, t) =>
  a.text === b.text ||
  isLaid(a.node, t) ||
  isLaid(b.node, t) ||
  [a, b].some(({ node }) => film.moving(node, t) || node.def.name === 'stretch') ||
  (a.part !== b.part && !areInOneOver(a.part, b.part, t));

/** @param seen { node, items }[] in the order of drawing */
export function reportTextsOnTexts(film, seen, t) {
  const items = seen.flatMap((one) => one.items.map((item) => ({ ...item, node: one.node })));
  const texts = items.flatMap((item, at) =>
    item.kind === 'text' ? [{ ...item, at, part: partOnStage(item.node, t) }] : [],
  );
  for (const [i, a] of texts.entries()) {
    for (const b of texts.slice(i + 1)) {
      if (mayMeet(film, a, b, t)) continue;
      if (!collide(film, a, b, t)) continue;
      if (isHidden(a, b, items.slice(a.at + 1, b.at))) continue;
      film.problem(
        `"${a.text}" and "${b.text}" lie on each other in ${called(a.part, film)} ${atTime(t)}`,
        'move or remove one of them',
        b.node.site,
        `texts ${a.text} ${b.text}`,
      );
    }
  }
}

const RING_PX = 7; // from what is marked to the ring

/** The marks that are fully drawn at t, each with its box. */
const ringsAt = (film, t) =>
  film.marks
    .filter((m) => t > m.from + 0.3 && t < m.until && !m.target.def.ownMark)
    .map(({ target }) => {
      const { x, y, w, h, k } = film.at(t, () => film.ringed(target));
      const out = RING_PX * k;
      return { node: target, box: [x - out, y - out, x + w * k + out, y + h * k + out] };
    });

function crossedText(film, { word, by, how }, t) {
  const isGrid = ['axes', 'plane'].includes(by.def.name);
  const words = `"${word.text}"`;
  if (how === 'ringed') {
    return [
      `the mark on ${called(by, film)} runs through ${words} ${atTime(t)}`,
      'mark a larger piece, or give the words more room',
    ];
  }
  if (how === 'painted') {
    return [
      `${words} in ${called(by, film)} is partly under what is drawn after it ${atTime(t)}`,
      'draw the words later, or one of the two in another place',
    ];
  }
  const name = isGrid ? `a line of the ${by.def.name}` : called(by, film);
  return [
    `${words} is ${how === 'crossed' ? 'crossed by' : 'partly under'} ${name} ${atTime(t)}`,
    isGrid
      ? 'put the words beside the line, not on it'
      : 'move one of the two to another place, or take it away first',
  ];
}

/** A message meets what it runs between. */
const isBetween = (node, by, t) =>
  node.ends?.some((end) => standsIn(end, by, t) || standsIn(by, end, t));

/** While a drawing plays, one thing in it may pass over another. */
const isPlaying = (node, t) => node.changes?.some(([from, to]) => from <= t && t < to);

/** Words that a line, a ring or another thing makes hard to read. */
export function reportCrossedWords(film, entries, told, t) {
  for (const found of touches(entries, ringsAt(film, t))) {
    const { node } = found.word;
    const { by, how } = found;
    const part = partOnStage(node, t);
    const other = by.nodes ? by.owner : partOnStage(by, t);
    const isOwn = how === 'painted';
    // a part may lie on a drawing, but not on its words; a drawing that fills the screen covers another one on purpose
    const isWordUnderPart = how === 'covered' && isDrawing(part) && !other.def.scene;
    const isMeant = isWordUnderPart ? areLaidOver : areInOneOver;
    if (isGrowing(node, t) || (isMeant(part, other, t) && !isOwn)) continue;
    if (isOwn && isPlaying(node, t)) continue;
    if (told.has(pair(part, other)) || isBetween(node, by, t)) continue;
    film.problem(
      ...crossedText(film, found, t),
      lineOf(node.site) ? node.site : by.site,
      `${how} ${node.def.carrier ? 'message' : part.id} ${by.def.name}`,
    );
  }
}
