// How large the things of a board are, and what is inside a plate.

import { clamp, PX } from '../../part/index.js';
import { CONTENT_PX, contentWidth } from '../shared/content.js';
import {
  BESIDE_PX,
  CODE_STYLE,
  CROSS_PX,
  EDGE_PX,
  HEAD_PX,
  ICON_PX,
  INSET_PX,
  LEVEL_PX,
  NAME_STYLE,
  PLACE_STYLE,
  SIDE_PX,
} from '../shared/plate.js';
import { isInner, kindOf } from './scenes.js';
import { isTray, TRAY_PX } from './tray.js';

export const SUB_STYLE = { size: 44, weight: 500 };
export const WORDS_STYLE = { weight: 700 };
const LINE_HEIGHT = 1.25;
/** From card to card, from a card to the words under it or beside it. */
const CARD_GAP_PX = 14;
export const SUB_GAP_PX = 16;
const SUB_HIGH_PX = 52;
/** The strip with the name of a row, and the room below its last card. */
const ROW_NAME_PX = 54;
const ROW_FOOT_PX = 12;
const ROW_GAP_PX = 8;
/** So much of the strip of a name is free below its letters. */
const NAME_FOOT_PX = 18;
/** From the side of a row to its first card. */
export const ROW_INSET_PX = 14;
/** The room of the tick beside the word on a card. */
export const TICK_PX = 50;
/** A place that is kept free, when the author does not say how large. */
const EMPTY_PX = { w: 300, h: 200 };
export const BAR_PX = { w: 420, h: 60, words: 56 };

/** Lines that look like code are set in its letters: they have a sign of it, or begin with a word in capitals. */
export const looksLikeCode = (runs) =>
  runs.some((line) => /[(){}[\];=_<>…]/.test(line) || /^[A-Z]{2,}\b/.test(line));

const rowsOfText = (text) => String(text ?? '').split('\n');
const widest = (pen, text, style) =>
  Math.max(...rowsOfText(text).map((row) => pen.measure(row, style)));

/** How large words are, by a name or a number of px: both grow with the other letters of the board. */
export const lettersOf = ({ size = 'm' }) => PX[size] ?? size;
const lineStyle = (runs) => (looksLikeCode(runs) ? CODE_STYLE : PLACE_STYLE);

/** What of a thing takes room: pairs [px at growth 1, px that do not grow], for its width and for its height. */
export function needsOf(pen, key, value, room) {
  const kind = kindOf(key, value);
  if (kind === 'plate') return needsOfPlate(pen, key, value, room);
  if (kind === 'card')
    return {
      w: [[wordsAndTick(pen, value), 0], ...subWidth(pen, value)],
      h: [[CONTENT_PX.h + (value.sub ? SUB_HIGH_PX : 0), 0]],
    };
  if (kind === 'words') {
    const px = lettersOf(value);
    return {
      w: [[widest(pen, value.words, { ...WORDS_STYLE, size: px }), 0]],
      h: [[rowsOfText(value.words).length * px * LINE_HEIGHT, 0]],
    };
  }
  if (kind === 'bar') {
    const words = [value.name, value.sub].filter(Boolean);
    const w = words.reduce((sum, text) => sum + pen.measure(text, NAME_STYLE) + 40, 0);
    return {
      w: [
        [0, value.w ?? BAR_PX.w],
        [w, 0],
      ],
      h: [[words.length ? BAR_PX.h + BAR_PX.words : BAR_PX.h, 0]],
    };
  }
  if (kind === 'empty') return { w: [[0, value.w ?? EMPTY_PX.w]], h: [[0, value.h ?? EMPTY_PX.h]] };
  const { w = 300, h = 200 } = room.guests(key);
  // a drawing of the author's has the px that he gave it; code and cells grow with the words
  return kind === 'draw' ? { w: [[0, w]], h: [[0, h]] } : { w: [[w, 0]], h: [[h, 0]] };
}

const wordsAndTick = (pen, { card, w, state }) =>
  contentWidth(pen, card, w) + (state === 'ok' ? TICK_PX : 0);

/** The least that a drawing and a bar ask for in a plate, when the author does not say it. */
const INNER_PX = { draw: { w: 260, h: 170 }, bar: { w: 260 } };
/** From what is in a plate beside a drawing to that drawing. */
const INNER_GAP_PX = 12;

/** What something that is no card asks for in a plate. */
function needsInPlate(pen, key, value, room) {
  const kind = kindOf(key, value);
  const own = { ...INNER_PX[kind], ...value };
  return kind === 'draw' ? { w: [[own.w, 0]], h: [[own.h, 0]] } : needsOf(pen, key, own, room);
}

const subWidth = (pen, { sub }, by = 0) => (sub ? [[widest(pen, sub, SUB_STYLE), by]] : []);

function needsOfPlate(pen, key, value, room) {
  const { name = key, icon, runs = [], holds = [], sub } = value;
  const inset = 2 * INSET_PX;
  const title =
    pen.measure(name, NAME_STYLE) +
    (icon ? ICON_PX + BESIDE_PX : 0) +
    (room.dies(key) ? CROSS_PX : 0) +
    2 * SIDE_PX;
  const style = lineStyle(runs);
  const own = room.cardsIn(key);
  const inner = room.innerOf(key);
  const w = [
    [title + (runs.length && own.most ? own.w + SIDE_PX : 0), 0],
    ...subWidth(pen, value, inset + 2 * SIDE_PX),
    ...runs.map((line) => [pen.measure(line, style) + 2 * SIDE_PX, inset]),
    ...holds.flatMap((row) => [
      [pen.measure(row, PLACE_STYLE) + 2 * SIDE_PX, inset],
      [room.cardsIn(`${key}/${row}`).w, inset + 2 * ROW_INSET_PX],
    ]),
    ...(runs.length ? [] : [[own.w, inset + 2 * ROW_INSET_PX]]),
    ...inner.w.map(([a, b]) => [a, b + inset]),
  ];
  const rows = holds.map((row) => rowHeight(room.cardsIn(`${key}/${row}`)));
  const direct = runs.length || holds.length ? 0 : directHeight(own);
  const high =
    HEAD_PX +
    runs.length * LEVEL_PX.usual * 0.86 +
    rows.reduce((sum, h) => sum + h, 0) +
    (sub ? rowsOfText(sub).length * SUB_HIGH_PX : 0);
  const isFilled = runs.length || direct || holds.length || inner.h.length;
  const px = EDGE_PX + (isFilled ? INSET_PX : 0) + holds.length * ROW_GAP_PX + (sub ? 6 : 0);
  // cards and a drawing that are never there together have the same room
  const both = inner.isWithCards ? direct : 0;
  const h = [
    [high + direct, px],
    ...inner.h.map(([a, b]) => [high + both + a, px + b + INNER_GAP_PX]),
  ];
  return { w, h };
}

const rowHeight = ({ most }) =>
  ROW_NAME_PX + Math.max(1, most) * (CONTENT_PX.h + CARD_GAP_PX) + ROW_FOOT_PX - CARD_GAP_PX;
/** A card with the words under it and the room to the next one. */
const seatHeight = ({ hasSub }) => CONTENT_PX.h + (hasSub ? SUB_HIGH_PX : 0) + CARD_GAP_PX;
const directHeight = (own) => (own.most ? own.most * seatHeight(own) + 2 * CARD_GAP_PX : 0);

/** Whether a plate has more in it than its name, or was given several cells: then it takes all of its room. */
export const isFull = (key, { runs, holds, at }, room) =>
  !!(runs?.length || holds?.length || room.cardsIn(key).most || room.innerOf(key).h.length) ||
  (at ?? []).some((one) => Array.isArray(one) && one[0] !== one[1]);

/** Where everything in a plate is, from its corner: the lines, the rows, the body for its cards, the `inner` one for what is no card, the words at its foot. */
export function insideOf(key, value, { h }, g, room) {
  const { runs = [], holds = [], sub } = value;
  const head = HEAD_PX * g;
  // what is in it does not move when its small words come: they have their room from the start
  const own = sub ? rowsOfText(sub).length : 0;
  const small = isFull(key, value, room) ? room.smallRows(key) : own;
  const foot = small ? small * SUB_HIGH_PX * g + 6 : 0;
  const end = h - EDGE_PX - (foot || INSET_PX);
  const inner = room.innerOf(key);
  const isShared = inner.h.length > 0 && (runs.length || holds.length || inner.isWithCards);
  const bottom = isShared ? end - pxAt(inner.h, g) - INNER_GAP_PX : end;
  const step = runs.length ? clamp((bottom - head) / runs.length, 0, LEVEL_PX.usual * g * 1.12) : 0;
  const lines = { from: head, step, h: runs.length * step + (runs.length ? 4 : 0) };
  const top = head + lines.h + (runs.length && holds.length ? ROW_GAP_PX : 0);
  const natural = holds.map((row) => rowHeight(room.cardsIn(`${key}/${row}`)) * g);
  const free = bottom - top - natural.reduce((sum, high) => sum + high + ROW_GAP_PX, -ROW_GAP_PX);
  let y = top;
  const rows = holds.map((name, i) => {
    const high = natural[i] + Math.max(0, free) / holds.length;
    const row = { name, y, h: high, nameAt: y + (ROW_NAME_PX / 2 + 2) * g };
    row.first = y + (ROW_NAME_PX + CONTENT_PX.h / 2) * g + Math.max(0, high - natural[i]) * 0.35;
    row.step = (CONTENT_PX.h + CARD_GAP_PX) * g;
    y += high + ROW_GAP_PX;
    return row;
  });
  const seat = seatHeight(room.cardsIn(key)) * g;
  const from = holds.length || inner.isWithCards ? bottom + INNER_GAP_PX : top;
  return { head, lines, rows, body: [top, bottom], inner: [from, end], seat, foot: end + 2 };
}

/** From the middle of a card down to its lower edge, or to that of the words under it. */
export const belowMiddle = ({ sub }, isBeside, g) =>
  (CONTENT_PX.h / 2 + (sub && !isBeside ? SUB_HIGH_PX : 0)) * g;

/** The middle of the n-th card in the body of a plate that holds `most` at once. */
export function seatsIn({ body: [top, bottom], seat }, { most, hasSub }, g) {
  // in a plate that is too low for them they go up as far as the letters of its name, and no further
  const start = Math.max(top - NAME_FOOT_PX * g, (top + bottom - Math.max(1, most) * seat) / 2);
  const middle = (seat - (hasSub ? SUB_HIGH_PX * g : 0)) / 2;
  return Array.from({ length: Math.max(1, most) }, (_, i) => start + i * seat + middle);
}

export const cardWidth = (pen, value, g) => wordsAndTick(pen, value) * g;

/** So many px these pairs are at this growth. */
export const pxAt = (pairs, g) => Math.max(...pairs.map(([a, b]) => a * g + b));

/** The box of what stands in a plate and is no card: a drawing has all the room there, anything else its own size in the middle of it. */
export function innerBox(pen, { key, value, plate, inside, g }, room) {
  const [from, to] = inside.inner;
  const all = { x: plate.x + INSET_PX, y: plate.y + from, w: plate.w - 2 * INSET_PX, h: to - from };
  const kind = kindOf(key, value);
  if (kind === 'draw') return all;
  const needs = needsInPlate(pen, key, value, room);
  const w = kind === 'bar' ? all.w : Math.min(all.w, pxAt(needs.w, g));
  const h = Math.min(all.h, pxAt(needs.h, g));
  return { x: all.x + (all.w - w) / 2, y: all.y + (all.h - h) / 2, w, h };
}

const NO_CARDS = { most: 0, w: 0, hasSub: false };
const NO_INNER = { w: [], h: [], isWithCards: false };

/** The cards of one scene: [the plate or row in which each stands, how wide it is there, whether it has small words]. */
function cardsOf(pen, scene, homeOf) {
  return Object.entries(scene)
    .filter(([key, value]) => kindOf(key, value) === 'card' && value.in !== undefined)
    .map(([, value]) => {
      const { sub, in: name } = value;
      const { path, isInRow } = homeOf(scene, name);
      const [w, small] = [wordsAndTick(pen, value), sub ? widest(pen, sub, SUB_STYLE) : 0];
      const both = w + (sub ? SUB_GAP_PX + small : 0);
      return { path, w: isInRow ? both : Math.max(w, small), hasSub: !!sub };
    });
}

/** What cards ask for that stand under each other: how many, and how wide; and those of a tray, which are one of them in its height. */
const onTop = (list) => ({ most: list.length, w: Math.max(...list.map(({ w }) => w)) });
const sideBySide = (list) => ({
  most: 1,
  w:
    list.reduce((sum, { w }) => sum + w + TRAY_PX.gap, -TRAY_PX.gap) +
    2 * TRAY_PX.end -
    2 * ROW_INSET_PX,
});

/** What all scenes together ask of each plate and each row: how many cards at once, and how wide they are. */
export function readRoom(pen, scenes, { homeOf, guests }) {
  const cards = new Map();
  const dead = new Set();
  const small = new Map();
  for (const scene of scenes) {
    for (const [key, { state, sub }] of Object.entries(scene)) {
      if (state === 'no') dead.add(key);
      if (sub) small.set(key, Math.max(small.get(key) ?? 0, rowsOfText(sub).length));
    }
    const byHome = Map.groupBy(cardsOf(pen, scene, homeOf), ({ path }) => path);
    for (const [path, list] of byHome) {
      const { most, w, hasSub } = cards.get(path) ?? NO_CARDS;
      const asks = isTray(scene[path]) ? sideBySide(list) : onTop(list);
      cards.set(path, {
        most: Math.max(most, asks.most),
        w: Math.max(w, asks.w),
        hasSub: hasSub || list.some((one) => one.hasSub),
      });
    }
  }
  const inner = new Map();
  const room = {
    guests,
    innerOf: (key) => inner.get(key) ?? NO_INNER,
    smallRows: (key) => small.get(key) ?? 0,
    dies: (key) => dead.has(key),
    cardsIn: (path) => cards.get(path) ?? NO_CARDS,
  };
  for (const scene of scenes) readInner(pen, scene, { room, inner, homeOf });
  return room;
}

/** What the plates of a scene hold that is no card, and whether cards stand beside it. */
function readInner(pen, scene, { room, inner, homeOf }) {
  const homesOf = (isMeant) =>
    Object.entries(scene)
      .filter(([key, value]) => value.in !== undefined && isMeant(key, value))
      .map(([key, value]) => ({ key, value, home: homeOf(scene, value.in) }));
  const withCards = new Set(
    homesOf((key, value) => !isInner(key, value)).map(({ home }) => home.path),
  );
  for (const { key, value, home } of homesOf(isInner)) {
    const { w, h, isWithCards } = room.innerOf(home.key);
    const needs = needsInPlate(pen, key, value, room);
    inner.set(home.key, {
      w: [...w, ...needs.w],
      h: [...h, ...needs.h],
      isWithCards: isWithCards || withCards.has(home.key),
    });
  }
}
