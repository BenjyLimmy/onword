// What it costs the words of a piece to stand somewhere:
// what they would lie on, and what they should rather not.

import { amount, clamp } from '../../part/index.js';
import { place } from '../shared/place.js';
import { area } from './area.js';
import { curve } from './curve.js';
import { sharedStretches } from './curve-geometry.js';
import { dot } from './dot.js';
import { level } from './level.js';
import {
  boxesMeet,
  HALF_HIGH,
  halfWidth,
  lineThroughBox,
  wordsBoxBeside,
  wordsShown,
} from './piece-words.js';
import { span } from './span.js';
import { step } from './step.js';
import { marksShown } from './tick-verbs.js';

/**
 * The words of a curve or a level may stand anywhere along it, those of the others at a few seats.
 */
export const hasFreeWords = (piece) => piece.def === curve.def || piece.def === level.def;

export const lineOf = (piece, up) => ({
  piece,
  ...piece.def.placeAlong.call(piece, piece.read(), up),
});

const NUMBER_SIDE = { left: 1, center: 0, right: -1 };

/**
 * The boxes of the words that stand already: of pieces done
 * before, at steps and spans, and of parts at a place.
 */
function wordsAround(plot, up, done, t) {
  const { pen, pieces, isThere } = plot;
  const boxes = [];
  for (const other of done) {
    if (!isThere(other) || wordsShown(other, t) <= 0.3) continue;
    const words = other.def.words.call(other, other.read(), up);
    if (amount(words?.text)) {
      boxes.push(wordsBoxBeside(words, halfWidth(pen, words.text), HALF_HIGH, up, other.below));
    }
  }
  const present = (def) => pieces.filter((piece) => piece.def === def && isThere(piece));
  for (const other of present(step.def)) {
    for (const number of other.numberPlaces(up)) {
      if (number.a <= 0.1) continue;
      const hw = halfWidth(pen, number.text);
      const cx = up.x0 + number.x + NUMBER_SIDE[number.align] * hw;
      boxes.push({ cx, cy: up.y1 + number.y, hw, hh: HALF_HIGH });
    }
  }
  for (const other of present(span.def)) {
    if (!amount(other.read().label)) continue;
    const { x, y, hw } = other.def.wordsPlace.call(other, other.read(), up);
    boxes.push({ cx: up.x0 + x, cy: up.y1 + y, hw, hh: HALF_HIGH });
  }
  for (const other of present(place.def)) {
    if (!other.kids.length) continue;
    const { x, y, w, h } = other.def.rect.call(other, pen, other.read(), up);
    boxes.push({ cx: x + w / 2, cy: y + h / 2, hw: w / 2, hh: h / 2 });
  }
  return boxes;
}

/** Everything that words of `piece` should keep clear of at this moment. */
export function surroundings(plot, piece, up, done, t) {
  const { axes, pieces, isThere } = plot;
  const present = pieces.filter(isThere);
  const lines = present.filter((other) => other.def.isLine).map((other) => lineOf(other, up));
  const own = lines.find((line) => line.piece === piece);
  return {
    words: wordsAround(plot, up, done, t),
    discs: present
      .filter((other) => other.def === dot.def && other !== piece)
      .map((other) => {
        const [x, y] = other.def.placeNow.call(other);
        return { cx: up.toX(x), cy: up.toY(y), hw: 16, hh: 16 };
      }),
    lines,
    own,
    shared:
      own && piece.def === curve.def
        ? lines.filter((line) => line !== own).flatMap((line) => sharedStretches(own, line))
        : [],
    areas: present
      .filter((other) => other.def === area.def && hasFreeWords(piece))
      .map((other) => {
        const [x, y, w, h] = other.def.body.call(other);
        return { x: x + up.x0, y: y + up.y1, w, h };
      }),
    grid: marksShown(axes, up, 'y')
      .filter((mark) => mark.a > 0.5)
      .map((mark) => mark.at),
  };
}

const touches = (box, { x, y, w, h }) =>
  box.cx + box.hw > x && box.cx - box.hw < x + w && box.cy > y && box.cy < y + h;

/** What words that may stand anywhere along their line should rather not stand on. */
function costAlongLine(words, box, { grid, own, shared, areas }) {
  let cost = 0;
  if (grid.some((y) => Math.abs(y - box.cy) < 17)) cost += 0.2;
  const comesLater = own && own.hi < words.px - 2;
  if (comesLater) cost += 0.8;
  const isAnyLines = shared.some(([from, to]) => words.px > from - 9 && words.px < to + 9);
  if (isAnyLines) cost += 0.7;
  if (areas.some((area) => touches(box, area))) cost += 0.25;
  return cost;
}

export function costOfSeat(piece, seat, { drop }, words, box, around) {
  const wide = hasFreeWords(piece) ? { ...box, hw: box.hw + 34 } : box;
  let cost =
    around.words.filter((other) => boxesMeet(wide, other)).length * 2 +
    around.discs.filter((other) => boxesMeet(box, other)).length +
    clamp(box.far / 160);
  for (const line of around.lines) {
    cost += lineThroughBox(line, box) * (line.piece === piece ? 2 : 1.5);
  }
  if (hasFreeWords(piece)) cost += costAlongLine(words, box, around);
  // the lines a dot drops run down and to the left
  if (piece.def === dot.def && drop > 0.5) {
    if (seat.below) {
      cost += 0.8;
    } else if (!seat.seat) {
      cost += 0.4;
    }
  }
  return cost;
}
