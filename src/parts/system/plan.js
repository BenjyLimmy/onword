// Where everything in a system is at one moment.

import { EDGE_PX } from '../shared/plate.js';
import { columnsIn, heightsIn } from './columns.js';
import { levelOf } from './levels.js';
import { FOOT_PX, OVER_PX, TITLE_PX } from './measures.js';
import { boxOfPlace } from './place.js';

/** A way that ends on another level turns so far before what it leads to; where the room is free, what is sent goes round the corner in full sight. */
const TURN_PX = { usual: 40, low: 120, down: 22 };
/** Closer than that two levels are one. */
const LEVEL_WITH_PX = 4;

/** `isWhole`: as if everything were there that ever comes. */
export function planSystem(system, room, { w, h }, isWhole = false) {
  const { growth, head, step } = heightsIn(h, room.count, room.growth);
  const top = TITLE_PX + head;
  const levels = Array.from({ length: room.count }, (_, i) => top + (i + 0.5) * step);
  const columns = columnsIn(room, growth);
  const boxes = new Map();
  const plan = { w, h, growth, head, step, levels, boxes };
  for (const thing of system.things) {
    const box = { ...columns[thing.column], ...reach(thing, plan, isWhole) };
    boxes.set(thing, box);
    for (const place of thing.places)
      boxes.set(
        place,
        boxOfPlace(place, box, levels[place.level], { growth, step, seats: room.seats }),
      );
    if (thing.head) {
      const y = TITLE_PX + head / 2;
      boxes.set(thing.head, boxOfPlace(thing.head, box, y, { growth, step, seats: room.seats }));
    }
  }
  return plan;
}

/** From where to where a thing goes down: `y` and `h`. */
function reach({ lines, places, level, isOver }, { levels, step, head, growth }, isWhole) {
  const to = (end) => ({ y: TITLE_PX, h: end - TITLE_PX + EDGE_PX });
  const low = (at) => levels[at] + Math.min(step / 2, 38 * growth) + FOOT_PX;
  if (!lines.length && !places.length)
    return to(Math.max(low(level), TITLE_PX + (isOver ? OVER_PX * growth : head)));
  const named = places.filter(({ tracks }) => tracks.name.first);
  if (lines.length || !named.length) return to(levels.at(-1) + step / 2 + FOOT_PX);
  const first = Math.min(...places.map((place) => place.level));
  const inOrder = [...named].sort((a, b) => a.level - b.level);
  const there = (place) => (isWhole ? 1 : Math.min(1, 2 * place.now.there));
  const end = inOrder.reduce((y, one) => y + (low(one.level) - y) * there(one), low(first));
  return to(end);
}

/** The points of a way from edge to edge: on its own level, with one turn at most just before its end. */
export function wayPoints(way, plan) {
  if (way.lane === undefined) return pointsBetween(way, plan);
  const { from, to } = way;
  const points = pointsBelow(
    from.line ? { line: from, goal: to } : { line: to, goal: from },
    way.lane,
    plan,
  );
  return from.line ? points : points.reverse();
}

/** From a line down beside its program, below what stands between, and into what is behind it. */
function pointsBelow({ line, goal }, lane, { boxes, levels }) {
  const [a, b] = [boxes.get(line.thing), boxes.get(goal.thing)];
  const side = b.x > a.x ? 1 : -1;
  const [x1, x2] = side > 0 ? [a.x + a.w, b.x] : [a.x, b.x + b.w];
  const [y1, low] = [levels[line.line.level], levels[lane]];
  const isWhole = !goal.place && low > b.y + 20 && low < b.y + b.h - 20;
  const y2 = isWhole ? low : levels[levelOf(goal) ?? 0];
  const [down, up] = [x1 + side * TURN_PX.down, x2 - side * TURN_PX.usual];
  return [
    [x1, y1],
    ...(lane === line.line.level
      ? []
      : [
          [down, y1],
          [down, low],
        ]),
    ...(Math.abs(y2 - low) < LEVEL_WITH_PX
      ? []
      : [
          [up, low],
          [up, y2],
        ]),
    [x2, y2],
  ];
}

function pointsBetween({ from, to, isLow }, { boxes, levels }) {
  const [a, b] = [boxes.get(from.thing), boxes.get(to.thing)];
  const toRight = b.x > a.x;
  const [x1, x2] = toRight ? [a.x + a.w, b.x] : [a.x, b.x + b.w];
  const [y1, y2] = levelsOf(from, to, a, b, levels);
  if (Math.abs(y1 - y2) < LEVEL_WITH_PX) {
    return [
      [x1, y1],
      [x2, y1],
    ];
  }
  const turn =
    x2 - (toRight ? 1 : -1) * Math.min(isLow ? TURN_PX.low : TURN_PX.usual, Math.abs(x2 - x1) / 2);
  return [
    [x1, y1],
    [turn, y1],
    [turn, y2],
    [x2, y2],
  ];
}

/** An end that is a whole thing meets the way where that comes, if it reaches so far. */
function levelsOf(from, to, a, b, levels) {
  const isExact = ({ line, place }) => !!(line || place);
  const at = (end) => levels[levelOf(end) ?? 0];
  const inside = (y, box) => y > box.y + 20 && y < box.y + box.h - 20;
  const [y1, y2] = [at(from), at(to)];
  if (!isExact(to) && inside(y1, b)) return [y1, y1];
  if (!isExact(from) && inside(y2, a)) return [y2, y2];
  return [y1, y2];
}
