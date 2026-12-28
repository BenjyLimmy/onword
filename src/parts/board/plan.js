// Where everything on a board is, in each of its scenes.

import { clamp } from '../../part/index.js';
import { boxOfCell, cellOf, FULL, gridOf, placed } from './grid.js';
import {
  cardWidth,
  innerBox,
  insideOf,
  isFull,
  needsOf,
  pxAt as px,
  ROW_INSET_PX,
  readRoom,
  seatsIn,
} from './room.js';
import { routeBetween, tidy } from './route.js';
import { isInner, isWay, kindOf, mean, waysIn } from './scenes.js';
import { acrossTray } from './tray.js';

const LEVELLINGS = 3;
const PAIR_PX = 20;
/** So wide is the room at the right of the foot that the sign for time to think takes, with some air. */
const SIGN_PX = 168;
/** Between two words at the foot of the picture. */
const FOOT_APART_PX = 80;

/** Pairs with the largest number that grows, for each that does not. */
function together(lists) {
  const most = new Map();
  for (const [a, b] of lists.flat()) most.set(b, Math.max(a, most.get(b) ?? 0));
  return [...most].map(([b, a]) => [a, b]);
}

const homeOf = (scene, name) => {
  const { key, row } = mean(scene, name);
  return { key, path: row === undefined ? key : `${key}/${row}`, isInRow: row !== undefined };
};

/** `scenes`: [{ values, trips, isAnew, isFirst, isToThink }], `isFirst`: of its board, `isToThink`: the viewer thinks while it stands; `guests(key)`: the size of a part that stands on the board; `letters`: how large the author wants the words. */
export function planBoard(pen, scenes, { guests, letters, isClose }) {
  const placeOf = placed(scenes.map(({ values }) => values));
  const all = scenes.map(({ values }) =>
    Object.fromEntries(Object.entries(values).map(([key, value]) => [key, placeOf(key, value)])),
  );
  const room = readRoom(pen, all, { homeOf, guests });
  const needs = needsOfAll(pen, all, room);
  const isToThink = (i) => scenes[i].isToThink;
  const footAt = (g) => footOf(all, needs, { g, isToThink });
  const grid = gridOf(
    [...needs.values()].filter(({ cell }) => cell),
    footAt,
    { letters, isClose },
  );
  const foot = footAt(grid.growth);
  const plan = { ...grid, needs, scenes: [], room };
  const seats = new Map(); // of each card the home and the height that it has
  const stands = all.map((scene) => standIn(pen, scene, { plan, foot }));
  levelNames(stands);
  for (const [i, now] of stands.entries())
    plan.scenes.push(planScene(pen, now, { ...scenes[i], i }, { plan, seats }));
  return plan;
}

/** For each thing in each of its cells what it needs there at most. */
function needsOfAll(pen, all, room) {
  const lists = new Map();
  for (const scene of all)
    for (const [key, value] of Object.entries(scene)) {
      if (isWay(key) || value.in !== undefined) continue;
      const cell = value.at && cellOf(value);
      const id = `${key} ${value.at ? JSON.stringify(value.at) : ''}`;
      const one = lists.get(id) ?? { key, cell, w: [], h: [] };
      lists.set(id, one);
      const { w, h } = needsOf(pen, key, value, room);
      one.w.push(w);
      one.h.push(h);
    }
  return new Map(
    [...lists].map(([id, { key, cell, w, h }]) => [
      id,
      { key, cell, needs: { w: together(w), h: together(h) } },
    ]),
  );
}

const isAtFoot = (key, value) =>
  kindOf(key, value) === 'words' &&
  value.in === undefined &&
  !value.at &&
  value.x === undefined &&
  value.y === undefined;

/** The words at the foot of the picture: those that are ever there together stand side by side. Those that are there while the viewer thinks go to the left as far as they can, for the sign at their right. */
function footOf(all, needs, { g, isToThink }) {
  const groups = [];
  const bySign = new Set();
  for (const [i, scene] of all.entries()) {
    const keys = Object.keys(scene).filter((key) => isAtFoot(key, scene[key]));
    if (!keys.length) continue;
    if (isToThink(i)) for (const key of keys) bySign.add(key);
    const met = groups.filter((group) => keys.some((key) => group.includes(key)));
    const one = [...new Set([...met.flat(), ...keys])];
    for (const group of met) groups.splice(groups.indexOf(group), 1);
    groups.push(one);
  }
  const sizeOf = (key) => {
    const { w, h } = needs.get(`${key} `).needs;
    return { w: px(w, g), h: px(h, g) };
  };
  const at = new Map();
  let [w, h] = [0, 0];
  for (const keys of groups) {
    const sizes = keys.map(sizeOf);
    const wide = sizes.reduce((sum, one) => sum + one.w + FOOT_APART_PX, -FOOT_APART_PX);
    const right = keys.some((key) => bySign.has(key)) ? SIGN_PX : 0;
    let x = clamp(FULL.x + FULL.w - right - wide, FULL.x, 960 - wide / 2);
    w = Math.max(w, wide);
    for (const [i, key] of keys.entries()) {
      at.set(key, { ...sizes[i], x });
      x += sizes[i].w + FOOT_APART_PX;
      h = Math.max(h, sizes[i].h);
    }
  }
  return { at, w, h };
}

/** The box of one thing in a scene, and its cell if it may go up and down in it. */
function boxOf(pen, key, value, { plan, foot }) {
  const { growth: g, room } = plan;
  const needs = needsOf(pen, key, value, room);
  const own = { w: px(needs.w, g), h: px(needs.h, g) };
  if (isAtFoot(key, value)) {
    const { x, w, h } = foot.at.get(key);
    return { box: { x, y: FULL.y + FULL.h - (foot.h + h) / 2, w, h } };
  }
  if (!value.at) {
    const { x = 960, y = 540, w = own.w, h = own.h } = value;
    return { box: { x: x - w / 2, y: y - h / 2, w, h } };
  }
  const cell = boxOfCell(plan, cellOf(value));
  const kind = kindOf(key, value);
  if (kind === 'plate' && isFull(key, value, room)) return { box: cell };
  const isWide = kind === 'plate' || (kind === 'bar' && !value.w);
  const w = isWide ? cell.w : own.w;
  const box = { x: cell.x + (cell.w - w) / 2, y: cell.y + (cell.h - own.h) / 2, w, h: own.h };
  return { box, cell: kind === 'plate' ? cell : null };
}

/** What stands in a scene, and where, before its ways and cards. */
function standIn(pen, scene, { plan, foot }) {
  const { growth: g, room } = plan;
  const boxes = new Map();
  const free = new Map(); // names alone: they may go up and down in their cell
  for (const [key, value] of Object.entries(scene)) {
    if (isWay(key) || value.in !== undefined) continue;
    const { box, cell } = boxOf(pen, key, value, { plan, foot });
    boxes.set(key, box);
    if (cell) free.set(key, cell);
  }
  const insides = new Map();
  for (const [key, box] of boxes)
    if (kindOf(key, scene[key]) === 'plate')
      insides.set(key, insideOf(key, scene[key], box, g, room));
  for (const [key, value] of Object.entries(scene)) {
    if (!isInner(key, value)) continue;
    const { key: home } = mean(scene, value.in);
    if (!insides.has(home)) continue;
    const own = { key, value, plate: boxes.get(home), inside: insides.get(home), g };
    boxes.set(key, innerBox(pen, own, room));
  }
  return { scene, boxes, insides, free, g, room, levels: new Map() };
}

function planScene(pen, now, { trips, landings, orders, isAnew, isFirst, i }, { plan, seats }) {
  // what falls on a card has the seat of that one
  for (const [key, under] of landings ?? []) if (seats.has(under)) seats.set(key, seats.get(under));
  const before = isFirst ? null : plan.scenes[i - 1];
  const ways = routesOf(now, before?.now);
  const cards = seatCards(pen, now, { ways, seats: isAnew ? new Map() : seats, trips, all: seats });
  layInTrays(cards, now, orders);
  const paths = new Map(
    trips.map((trip) => [trip.key, pathOf(trip, { now, ways, cards, before })]),
  );
  now.ways = ways;
  const { scene, boxes, insides, g } = now;
  const kinds = new Map(Object.entries(scene).map(([key, value]) => [key, kindOf(key, value)]));
  return { now, scene, kinds, boxes, insides, ways, cards, paths, g };
}

/** On which height a way meets this: that of a line or a row, or of the one card that a plate holds; null where any will do. */
function levelAt({ scene, boxes, insides, free, levels, g, room }, { key, row, line }) {
  const box = boxes.get(key);
  const inside = insides.get(key);
  if (!box || !inside) return null;
  if (line !== undefined)
    return box.y + inside.lines.from + (scene[key].runs.indexOf(line) + 0.5) * inside.lines.step;
  if (row !== undefined) return box.y + inside.rows.find(({ name }) => name === row).first;
  if (free.has(key)) return levels.get(key) ?? null;
  const own = room.cardsIn(key);
  const { runs, holds } = scene[key];
  if (own.most !== 1 || runs?.length || holds?.length) return null;
  const isTall = scene[key].at && cellOf(scene[key]).h[1] > cellOf(scene[key]).h[0];
  return isTall ? null : box.y + seatsIn(inside, own, g)[0];
}

/**
 * What has only a name stands level with what its ways come from or lead to, so that they are straight.
 * In one cell it keeps its height all through the film, from before the first of its ways is there.
 */
function levelNames(stands) {
  const found = new Map();
  const idOf = ({ scene }, key) => `${key} ${JSON.stringify(scene[key].at)}`;
  const set = ({ boxes, free, levels }, key, level) => {
    const [box, cell] = [boxes.get(key), free.get(key)];
    const y = Math.min(Math.max(level - box.h / 2, cell.y), cell.y + cell.h - box.h);
    boxes.set(key, { ...box, y });
    levels.set(key, y + box.h / 2);
  };
  const take = (now, one, other) => {
    const { boxes, free, levels } = now;
    if (!free.has(one.key) || levels.has(one.key)) return;
    const [box, cell, next] = [boxes.get(one.key), free.get(one.key), boxes.get(other.key)];
    const isBeside = next && (next.x + next.w <= box.x || next.x >= box.x + box.w);
    const level = isBeside ? levelAt(now, other) : null;
    if (level === null || level < cell.y || level > cell.y + cell.h) return;
    set(now, one.key, level);
    if (!found.has(idOf(now, one.key))) found.set(idOf(now, one.key), levels.get(one.key));
  };
  for (const now of stands)
    for (let n = 0; n < LEVELLINGS; n++)
      for (const { from, to } of waysIn(now.scene)) {
        take(now, from, to);
        take(now, to, from);
      }
  for (const now of stands)
    for (const key of now.free.keys()) {
      const level = found.get(idOf(now, key));
      if (level !== undefined) set(now, key, level);
    }
}

const SOLID = ['plate', 'code', 'cells', 'draw', 'empty'];
/** What a way goes round. What stands in a plate is in nobody's way. */
const isSolid = (scene, key) =>
  SOLID.includes(kindOf(key, scene[key])) && scene[key].in === undefined;

/** The ways of a scene. One that was there before stays as it is, as long as nothing on it is another. */
function routesOf(now, before) {
  const { scene, boxes } = now;
  const found = waysIn(scene).filter(({ from, to }) => boxes.has(from.key) && boxes.has(to.key));
  const solid = ({ scene: values, boxes: all }) =>
    JSON.stringify([...all].filter(([key]) => isSolid(values, key)));
  const isSame = before && solid(now) === solid(before);
  const plates = [...boxes].filter(([key]) => isSolid(scene, key));
  const routes = new Map();
  for (const { key } of found)
    if (isSame && before.ways.has(key)) routes.set(key, before.ways.get(key));
  const far = ({ from, to }) => {
    const [[ax, ay], [bx, by]] = [from, to].map(({ key }) => middleOf(boxes.get(key)));
    return Math.abs(ax - bx) + Math.abs(ay - by);
  };
  for (const way of found.toSorted((p, q) => far(p) - far(q))) {
    const { key, from, to } = way;
    if (routes.has(key)) continue;
    const [a, b] = [from, to].map((end) => ({
      box: boxes.get(end.key),
      level: levelAt(now, end),
      isInside: (end.line ?? end.row) !== undefined,
    }));
    straighten(now, [a, b], [from, to]);
    const others = plates
      .filter(
        ([name, box]) =>
          name !== from.key && name !== to.key && !isIn(a.box, box) && !isIn(b.box, box),
      )
      .map(([, box]) => box);
    const back = found.find((one) => one.from.key === to.key && one.to.key === from.key);
    const isFirst = !back || found.indexOf(back) > found.indexOf(way);
    const pair = isFirst ? -PAIR_PX : PAIR_PX;
    const lines = [...routes.values()].map(({ points }) => points);
    const points = routeBetween(a, b, { others, lines, shift: back ? pair : 0 });
    routes.set(key, { from, to, points: points ?? straight(a.box, b.box), isBlocked: !points });
  }
  return routes;
}

/** A row takes an arrow anywhere on its height: level with the line that it comes from, it is straight. */
function straighten({ insides }, ends, names) {
  const [start, end] = ends;
  const body = insides.get(names[1].key)?.body;
  // what comes to a plate takes the height on which it comes, so the way to it may be straight
  if (body && !end.isInside && start.level !== null) {
    const level = start.level - end.box.y;
    if (level > body[0] + 30 && level < body[1] - 30) end.level = start.level;
  }
  for (const [i, { key, row }] of names.entries()) {
    const [own, other] = [ends[i], ends[1 - i]];
    if (row === undefined || !other.isInside || names[1 - i].row !== undefined) continue;
    const { y, h } = insides.get(key).rows.find(({ name }) => name === row);
    const level = other.level - own.box.y;
    if (level > y + 14 && level < y + h - 14) own.level = other.level;
  }
}

const isIn = (box, outer) =>
  box.x >= outer.x &&
  box.y >= outer.y &&
  box.x + box.w <= outer.x + outer.w &&
  box.y + box.h <= outer.y + outer.h;
const middleOf = ({ x, y, w, h }) => [x + w / 2, y + h / 2];
const straight = (a, b) => [middleOf(a), middleOf(b)];

/** Every card gets a seat that it keeps as long as it stays: level with the way on which it came, else the first one that is free. */
function seatCards(pen, now, { ways, seats, trips, all }) {
  const { scene, boxes, insides, g, room } = now;
  const cards = new Map();
  const taken = new Map();
  const list = Object.entries(scene).filter(
    ([key, value]) => kindOf(key, value) === 'card' && value.in !== undefined,
  );
  const stays = ([key, value]) => seats.get(key)?.home === homeOf(scene, value.in).path;
  for (const [key, value] of [...list.filter(stays), ...list.filter((one) => !stays(one))]) {
    const { key: home, path, isInRow } = homeOf(scene, value.in);
    const [box, inside] = [boxes.get(home), insides.get(home)];
    const others = taken.get(path) ?? [];
    taken.set(path, others);
    const w = cardWidth(pen, value, g);
    const own = room.cardsIn(path);
    const { runs, holds } = scene[home];
    let seat;
    if (isInRow) {
      const row = inside.rows.find(({ name }) => name === value.in || `${home}/${name}` === path);
      const places = Array.from(
        { length: Math.max(1, own.most) },
        (_, n) => row.first + n * row.step,
      );
      seat = {
        x: box.x + 12 + ROW_INSET_PX + w / 2,
        y: box.y + pick(places, null, others, row.step),
        isBeside: true,
      };
    } else if (runs?.length || holds?.length) {
      seat = { x: box.x + box.w - 24 - w / 2, y: box.y + inside.head / 2, isBeside: false };
    } else {
      const places = seatsIn(inside, own, g);
      const wanted = levelOfArrival(
        trips.find((trip) => trip.key === key),
        ways,
        home,
      );
      const [top, bottom] = inside.body;
      const inBody = (y) => y > top + 20 && y < bottom - 20;
      const level = wanted !== null && inBody(wanted - box.y) ? wanted - box.y : null;
      seat = {
        x: box.x + box.w / 2,
        y: box.y + pick(places, level, others, inside.seat - 8),
        isBeside: false,
      };
    }
    if (stays([key, value])) seat.y = box.y + seats.get(key).y;
    others.push(seat.y - box.y);
    cards.set(key, { ...seat, w, home, path });
  }
  all.clear();
  for (const [key, { y, home, path }] of cards)
    all.set(key, { home: path, y: y - boxes.get(home).y });
  return cards;
}

/** In a tray cards lie side by side, all on one height. */
function layInTrays(cards, { scene, boxes, insides, g, room }, orders) {
  for (const [tray, order] of orders ?? []) {
    const box = boxes.get(tray);
    const here = order.filter((key) => cards.has(key));
    const widths = new Map(here.map((key) => [key, cards.get(key).w]));
    const places = acrossTray({ box, tray: scene[tray].tray, order: here, widths, g });
    const [y] = seatsIn(insides.get(tray), room.cardsIn(tray), g);
    for (const key of here) cards.set(key, { ...cards.get(key), x: places.get(key), y: box.y + y });
  }
}

/** The place that is wanted if it is free, or the nearest one that is; without a wish the first free one. */
function pick(places, wanted, taken, step) {
  const isFree = (y) => taken.every((other) => Math.abs(other - y) >= step - 1);
  if (wanted === null) return places.find(isFree) ?? places.at(-1);
  for (let n = 0; n < 12; n++)
    for (const y of [wanted + n * (step + 6), wanted - n * (step + 6)]) if (isFree(y)) return y;
  return wanted;
}

function levelOfArrival(trip, ways, home) {
  const last = trip?.legs.at(-1);
  const way = last?.way && ways.get(last.way);
  if (!way) return null;
  const [p, q] = way.to.key === home ? way.points.slice(-2) : way.points.slice(0, 2);
  return p[1] === q[1] ? p[1] : null;
}

/** The points of a way on which something goes: from its seat along the arrows, behind what it passes, to its new seat. */
function pathOf({ key, stops, legs, start, isMessage }, { now, ways, cards, before }) {
  const { boxes } = now;
  const placeOf = (stop) => {
    if (Array.isArray(stop)) return stop;
    const level = levelAt(now, stop);
    const [x, y] = middleOf(boxes.get(stop.key) ?? before.boxes.get(stop.key));
    return [x, level ?? y];
  };
  const seat = (name, scene) => {
    const card = scene?.cards.get(name);
    if (card) return [card.x, card.y];
    return scene?.boxes.has(name) ? middleOf(scene.boxes.get(name)) : null;
  };
  const first = seat(start, before) ?? placeOf(stops[0]);
  const last = isMessage ? null : (seat(key, { cards, boxes }) ?? placeOf(stops.at(-1)));
  const points = [first];
  for (const leg of legs) {
    const way = leg.way && (ways.get(leg.way) ?? before?.ways.get(leg.way));
    const isBack = way && way.to.key === leg.from.key && way.from.key !== leg.from.key;
    const along = isBack ? way.points.toReversed() : way?.points;
    const own = along ?? besides(leg, now, before);
    // out of a box it goes on the height, or the breadth, on which the way begins
    if (own.length) join(points, own);
  }
  if (last) join(points, [last]);
  return tidy(points);
}

/** Goes on to these points with a square turn, not across. */
function join(points, next) {
  const [x, y] = points.at(-1);
  const [p, q] = next;
  if (p[0] !== x && p[1] !== y) {
    const isAcross = q ? q[1] === p[1] : points.length > 1 && points.at(-2)[1] === y;
    points.push(isAcross === !!q ? [x, p[1]] : [p[0], y]);
  }
  points.push(...next);
}

/** No arrow leads there: round what stands between. */
function besides({ from, to }, { boxes, scene }, before) {
  if (Array.isArray(from) || Array.isArray(to)) return Array.isArray(to) ? [to] : [];
  const [a, b] = [from, to].map((end) => ({
    box: boxes.get(end.key) ?? before?.boxes.get(end.key),
  }));
  if (!a.box || !b.box || from.key === to.key) return [];
  const others = [...boxes]
    .filter(([key]) => kindOf(key, scene[key]) === 'plate' && key !== from.key && key !== to.key)
    .map(([, box]) => box);
  return routeBetween(a, b, { others }) ?? [];
}
