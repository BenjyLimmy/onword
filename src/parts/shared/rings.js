// How far out the ring of mark() lies: clear of the letters it goes round, and of those that stand beside it.

import { CAPTION, captionScale, captionSide } from '../../layout/index.js';
import { amount, parentAt, rig } from '../../part/index.js';
import { clock } from '../../time/index.js';

/** From the edge of a thing to the middle of the ring. */
const RING_PX = 7;
const HALF_STROKE_PX = 2.5;
/** From a thing with a face to the ring round it. */
const CARD_RING_PX = 14;
/** The same, where that thing stands right under the title of its frame. */
const RING_UNDER_TITLE_PX = 9;
/** A thing that begins this high up in its frame stands right under the title. */
const TITLE_REACH_PX = 112;
/** The least that is seen between a card and the ring round several of them. */
const CARD_GAP_PX = 8;
const CAPTION_PX = 40;

/** Clear of the ends of words this large: a third of their size. */
const clearOfLetters = (px) => px / 3 + HALF_STROKE_PX;

/** Round words on the ground: a line of text has air above and below its letters. */
export const roundWords = (px) => [clearOfLetters(px), RING_PX, RING_PX];

/** Round a thing with a face. Words written over or under it are taken in; between it and the title over it the ring lies in the middle. */
export function roundThing(node) {
  const caption = roundCaption(node);
  if (caption) return caption;
  const out = underTitle(node);
  return out === undefined
    ? undefined
    : [out - CARD_RING_PX + RING_PX, out - CARD_RING_PX + RING_PX];
}

function roundCaption(node) {
  const { film } = rig;
  const { label } = node.now;
  if (node.def.ownLabel || !label) return null;
  const scale = captionScale(node);
  const high = amount(node.read().label) * CAPTION.high * scale;
  if (!high) return null;
  const wide = film.pen().measure(String(label), { size: CAPTION_PX * scale, weight: 500 });
  const beyond = (wide - film.extent(node).w) / 2;
  const side = Math.max(0, beyond + clearOfLetters(CAPTION_PX) - CARD_RING_PX);
  return captionSide(node) === 'top' ? [side, high, 0] : [side, 0, high];
}

/** How far out the ring of a thing may lie that stands right under the title of its frame: in the middle between the two, where it passes below those words. */
function underTitle(node) {
  const { film } = rig;
  let frame = parentAt(node, clock.t);
  while (frame?.def.layout && !frame.framed) frame = parentAt(frame, clock.t);
  if (!frame?.def.layout) return undefined;
  const at = film.place(node);
  const outer = film.place(frame);
  if ((at.y - outer.y) / outer.k >= TITLE_REACH_PX) return undefined;
  if (!(amount(frame.read().label) > 0.5)) return undefined;
  const title = frame.def.title.call(frame, film.pen());
  const passesBelow =
    at.x - CARD_RING_PX * at.k < outer.x + (title.x + title.w) * outer.k &&
    at.x + (at.w + CARD_RING_PX) * at.k > outer.x + title.x * outer.k;
  if (!passesBelow) return undefined;
  const halfway = (at.y - outer.y - (title.y + title.h) * outer.k) / 2 / at.k;
  return Math.max(HALF_STROKE_PX + 1, Math.min(RING_UNDER_TITLE_PX, halfway));
}

/** Round what stands in a row or column that has no frame: where words stand at its edge, clear of them. */
export function roundAll(node) {
  if (node.framed) return roundThing(node);
  const { film } = rig;
  const at = film.extent(node);
  const out = [RING_PX, RING_PX, RING_PX];
  for (const thing of thingsInOpenLayouts(node))
    if (film.presence(thing) > 0.5) makeRoomFor(thing, at, out);
  const top = underTitle(node);
  if (top !== undefined) out[1] = Math.min(out[1], Math.max(top, HALF_STROKE_PX + 1));
  return out;
}

const thingsInOpenLayouts = (node) =>
  node.members
    .target(clock.t)
    .flatMap((kid) => (kid.def.layout && !kid.framed ? thingsInOpenLayouts(kid) : [kid]));

/** Widens `out`, the ring round a box at `at`, so that it is clear of this thing where that stands at the edge. */
function makeRoomFor(thing, at, out) {
  const { film } = rig;
  const place = film.place(thing);
  const scale = place.k / at.k;
  const { label } = thing.now;
  if (!thing.def.ownLabel && label) {
    const px = CAPTION_PX * captionScale(thing);
    const wide = film.pen().measure(String(label), { size: px, weight: 500 });
    if (wide) out[0] = Math.max(out[0], clearOfLetters(px) * scale - (at.w - wide * scale) / 2);
  }
  const isText = thing.def.name === 'text';
  if (!isText && !thing.def.framed) return;
  const ring = isText
    ? thing.ring.map((v) => v * scale)
    : Array(3).fill((CARD_GAP_PX + HALF_STROKE_PX) * scale);
  const isNear = (a, b) => Math.abs(a - b) < 4 * at.k;
  if (isNear(place.x, at.x) || isNear(place.x + place.w * place.k, at.x + at.w * at.k))
    out[0] = Math.max(out[0], ring[0]);
  if (isNear(place.y, at.y)) out[1] = Math.max(out[1], ring[1]);
  if (isNear(place.y + place.h * place.k, at.y + at.h * at.k)) out[2] = Math.max(out[2], ring[2]);
}

/** How far to the left and to the right of some words of a line their ring lies: in the middle of the space to the next word, and clear of the letters where there is none. */
export function clearBeside(line, words, px) {
  const start = words ? line.indexOf(words) : 0;
  const end = words ? line[start + words.length] : undefined;
  return [clearOfNeighbour(line[start - 1], px), clearOfNeighbour(end, px)];
}

function clearOfNeighbour(letter, px) {
  if (letter === undefined || letter === '\n') return clearOfLetters(px);
  return /\s/.test(letter) ? 0.13 * px : 9;
}
