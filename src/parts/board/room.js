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
import { kindOf } from './scenes.js';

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
/** From the side of a row to its first card. */
export const ROW_INSET_PX = 14;
export const BAR_PX = { w: 420, h: 60, words: 56 };

/** Lines that look like code are set in its letters: they have a sign of it, or begin with a word in capitals. */
export const looksLikeCode = (runs) =>
  runs.some((line) => /[(){}[\];=_<>…]/.test(line) || /^[A-Z]{2,}\b/.test(line));

const rowsOfText = (text) => String(text ?? '').split('\n');
const widest = (pen, text, style) =>
  Math.max(...rowsOfText(text).map((row) => pen.measure(row, style)));

export const wordsPx = ({ size = 'm' }) => PX[size] ?? PX.m;
const lineStyle = (runs) => (looksLikeCode(runs) ? CODE_STYLE : PLACE_STYLE);

/** What of a thing takes room: pairs [px at growth 1, px that do not grow], for its width and for its height. */
export function needsOf(pen, key, value, room) {
  const kind = kindOf(key, value);
  if (kind === 'plate') return needsOfPlate(pen, key, value, room);
  if (kind === 'card')
    return {
      w: [[contentWidth(pen, value.card), 0], ...subWidth(pen, value)],
      h: [[CONTENT_PX.h + (value.sub ? SUB_HIGH_PX : 0), 0]],
    };
  if (kind === 'words') {
    const px = wordsPx(value);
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
  const { w = 300, h = 200 } = room.guests(key);
  // a drawing of the author's has the px that he gave it; code and cells grow with the words
  return kind === 'draw' ? { w: [[0, w]], h: [[0, h]] } : { w: [[w, 0]], h: [[h, 0]] };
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
  const w = [
    [title + (runs.length && own.most ? own.w + SIDE_PX : 0), 0],
    ...subWidth(pen, value, inset + 2 * SIDE_PX),
    ...runs.map((line) => [pen.measure(line, style) + 2 * SIDE_PX, inset]),
    ...holds.flatMap((row) => [
      [pen.measure(row, PLACE_STYLE) + 2 * SIDE_PX, inset],
      [room.cardsIn(`${key}/${row}`).w, inset + 2 * ROW_INSET_PX],
    ]),
    ...(runs.length ? [] : [[own.w, inset + 2 * ROW_INSET_PX]]),
  ];
  const rows = holds.map((row) => rowHeight(room.cardsIn(`${key}/${row}`)));
  const direct = runs.length || holds.length ? 0 : directHeight(own);
  const high =
    HEAD_PX +
    runs.length * LEVEL_PX.usual * 0.86 +
    rows.reduce((sum, h) => sum + h, 0) +
    direct +
    (sub ? rowsOfText(sub).length * SUB_HIGH_PX : 0);
  const gaps = (runs.length || direct || holds.length ? INSET_PX : 0) + holds.length * ROW_GAP_PX;
  return { w, h: [[high, EDGE_PX + gaps + (sub ? 6 : 0)]] };
}

const rowHeight = ({ most }) =>
  ROW_NAME_PX + Math.max(1, most) * (CONTENT_PX.h + CARD_GAP_PX) + ROW_FOOT_PX - CARD_GAP_PX;
/** A card with the words under it and the room to the next one. */
const seatHeight = ({ hasSub }) => CONTENT_PX.h + (hasSub ? SUB_HIGH_PX : 0) + CARD_GAP_PX;
const directHeight = (own) => (own.most ? own.most * seatHeight(own) + 2 * CARD_GAP_PX : 0);

/** Whether a plate has more in it than its name, or was given several cells: then it takes all of its room. */
export const isFull = (key, { runs, holds, at }, room) =>
  !!(runs?.length || holds?.length || room.cardsIn(key).most) ||
  (at ?? []).some((one) => Array.isArray(one) && one[0] !== one[1]);

/** Where everything in a plate is, from its corner: the lines, the rows, the body for its cards, the words at its foot. */
export function insideOf(key, value, { h }, g, room) {
  const { runs = [], holds = [], sub } = value;
  const head = HEAD_PX * g;
  // what is in it does not move when its small words come: they have their room from the start
  const own = sub ? rowsOfText(sub).length : 0;
  const small = isFull(key, value, room) ? room.smallRows(key) : own;
  const foot = small ? small * SUB_HIGH_PX * g + 6 : 0;
  const bottom = h - EDGE_PX - (foot || INSET_PX);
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
  return { head, lines, rows, body: [top, bottom], seat, foot: bottom + 2 };
}

/** The middle of the n-th card in the body of a plate that holds `most` at once. */
export function seatsIn({ body: [top, bottom], seat }, { most, hasSub }, g) {
  const start = (top + bottom - Math.max(1, most) * seat) / 2;
  const middle = (seat - (hasSub ? SUB_HIGH_PX * g : 0)) / 2;
  return Array.from({ length: Math.max(1, most) }, (_, i) => start + i * seat + middle);
}

export const cardWidth = (pen, { card }, g) => contentWidth(pen, card) * g;

const NO_CARDS = { most: 0, w: 0, hasSub: false };

/** The cards of one scene: [the plate or row in which each stands, how wide it is there, whether it has small words]. */
function cardsOf(pen, scene, homeOf) {
  return Object.entries(scene)
    .filter(([key, value]) => kindOf(key, value) === 'card' && value.in !== undefined)
    .map(([, { card, sub, in: name }]) => {
      const { path, isInRow } = homeOf(scene, name);
      const [w, small] = [contentWidth(pen, card), sub ? widest(pen, sub, SUB_STYLE) : 0];
      const both = w + (sub ? SUB_GAP_PX + small : 0);
      return { path, w: isInRow ? both : Math.max(w, small), hasSub: !!sub };
    });
}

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
      cards.set(path, {
        most: Math.max(most, list.length),
        w: Math.max(w, ...list.map((one) => one.w)),
        hasSub: hasSub || list.some((one) => one.hasSub),
      });
    }
  }
  return {
    guests,
    smallRows: (key) => small.get(key) ?? 0,
    dies: (key) => dead.has(key),
    cardsIn: (path) => cards.get(path) ?? NO_CARDS,
  };
}
