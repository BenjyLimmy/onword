// The scenes of a board: what an author writes of a thing, what a name means, and the next scene out of the last one.

import { isOptions, known, PX, problem } from '../../part/index.js';
import { near, quote } from '../../problems.js';

/** What a thing is says its first word; without one of these it is a plate. */
const KINDS = ['card', 'words', 'bar', 'cells', 'code', 'draw', 'empty'];
/** What lies over what. */
const LAYERS = ['way', 'empty', 'plate', 'bar', 'cells', 'code', 'draw', 'words', 'card'];
export const layerOf = (kind) => LAYERS.indexOf(kind);
const PLACE = ['at', 'x', 'y'];
/** What each kind takes. A drawing also takes numbers of its own. */
const TAKES = {
  plate: [...PLACE, 'w', 'h', 'name', 'icon', 'sub', 'runs', 'ran', 'holds', 'tray', 'state', 'as'],
  card: ['card', 'in', ...PLACE, 'w', 'sub', 'crossed', 'state', 'as'],
  words: ['words', 'in', ...PLACE, 'size', 'as'],
  bar: ['bar', 'in', ...PLACE, 'w', 'name', 'sub', 'as'],
  cells: ['cells', 'of', 'in', ...PLACE, 'as'],
  code: ['code', 'in', ...PLACE, 'size'],
  empty: ['empty', 'in', ...PLACE, 'w', 'h'],
  way: ['short', 'state', 'as'],
};
const ARROW = ' -> ';

export const isWay = (key) => key.includes(ARROW);
export const kindOf = (key, value) =>
  isWay(key) ? 'way' : (KINDS.find((kind) => kind in value) ?? 'plate');

/** The scene after this one. What is wrong in the patch is told, and left out. */
export function sceneAfter(board, before, patch) {
  const after = { ...before };
  for (const [key, given] of Object.entries(patch ?? {})) {
    if (given === null) delete after[key];
    else if (!isOptions(given))
      problem(
        `${quote(key)} on ${board.title} is ${quote(given)}`,
        `write { ${quote(key)}: { ... } }, or null when it goes`,
      );
    else if (given.onto !== undefined) landOn(board, after, before, { key, given });
    else if (isKnown(board, key, given, before)) after[key] = merged(key, before[key], given);
  }
  for (const [key, value] of Object.entries(after))
    if (value.in !== undefined && !hasRoomFor(board, after, key)) delete after[key];
  return after;
}

/** A card falls on another one: it stands where that one stood, with its small words and its look unless it has its own, and the other one is gone. */
function landOn(board, after, before, { key, given: { onto, ...given } }) {
  const under = before[onto];
  if (onto === key || !under || kindOf(onto, under) !== 'card') {
    const cards = Object.keys(before).filter((name) => kindOf(name, before[name]) === 'card');
    const others = cards.filter((name) => name !== key);
    problem(
      `${quote(key)} falls onto ${quote(onto)}, and that is no other card on ${board.title}`,
      others.length
        ? `its cards are ${near(String(onto), others).map(quote).join(', ')}`
        : undefined,
    );
    return;
  }
  const place = Object.fromEntries(['in', ...PLACE].map((name) => [name, under[name] ?? null]));
  after[key] = merged(key, { ...under, ...before[key], ...place }, given);
  delete after[onto];
}

/** The cards that fall on another one in this step: [the one that falls, the one that it takes the place of][]. */
export const landingsIn = (patch) =>
  Object.entries(patch ?? {})
    .filter(([, given]) => given?.onto !== undefined)
    .map(([key, { onto }]) => [key, onto]);

/** A card stands in a plate or in a row of it, anything else in a plate. */
function hasRoomFor(board, scene, key) {
  const found = findIn(board, scene, scene[key].in, key);
  if (!found) return false;
  const kind = kindOf(key, scene[key]);
  if (kind === 'card' || (found.row === undefined && found.line === undefined)) return true;
  problem(
    `${quote(key)}, a ${kind}, cannot stand in ${quote(scene[key].in)}, a row or a line`,
    `only a card has room there; write in: ${quote(found.key)}, the whole plate`,
  );
  return false;
}

/** What stands in a plate and is no card: the plate gives it the room below its name. */
export const isInner = (key, value) => value.in !== undefined && kindOf(key, value) !== 'card';

/** A thing that is new says what it is, or where it stands: else its name is written wrong. */
function isKnown(board, key, given, before) {
  if (before[key] || isWay(key) || board.isFirst) return true;
  const isPlate = kindOf(key, given) === 'plate';
  if (!isPlate || ['at', 'x', 'icon', 'runs', 'holds'].some((name) => name in given)) return true;
  const names = Object.keys(before).filter((name) => !isWay(name));
  problem(
    `${board.title} has no ${quote(key)}`,
    `it has ${near(key, names).map(quote).join(', ')}; a new thing says where it stands: { at: [2, 1] }`,
  );
  return false;
}

function merged(key, before, given) {
  const isOther =
    before && kindOf(key, given) !== 'plate' && kindOf(key, given) !== kindOf(key, before);
  const all = { ...(isOther ? {} : before), ...given };
  const value = Object.fromEntries(Object.entries(all).filter(([, x]) => x !== null));
  const kind = kindOf(key, value);
  if (kind === 'draw') return value;
  if (kind === 'plate' && value.tray) tellWrongTray(key, value);
  if (kind === 'words') tellWrongSize(key, value);
  return known(value, TAKES[kind], `${quote(key)}, a ${kind} on a board,`);
}

function tellWrongSize(key, value) {
  const { size } = value;
  if (size === undefined || Object.hasOwn(PX, size) || size > 0) return;
  problem(
    `the size of ${quote(key)} is ${quote(size)}`,
    `write ${Object.keys(PX).map(quote).join(', ')}, or a number, size: 112: 'm' is ${PX.m}`,
  );
  delete value.size;
}

function tellWrongTray(key, value) {
  if (![true, 'right', 'left'].includes(value.tray)) {
    problem(
      `the tray ${quote(key)} has its first card at ${quote(value.tray)}`,
      "write tray: 'right', or 'left'",
    );
    value.tray = true;
  }
  if (!value.runs && !value.holds) return;
  problem(
    `${quote(key)} is a tray, in which cards lie side by side, and has lines or rows`,
    'leave out runs and holds, or leave out tray: the cards of a row stand under each other',
  );
  delete value.tray;
}

/** The two names of a way. A line of a program may have an arrow in it too: then the names decide. */
function endsOf(scene, key) {
  const words = key.split(ARROW);
  const pairs = words
    .slice(1)
    .map((_, i) => [words.slice(0, i + 1).join(ARROW), words.slice(i + 1).join(ARROW)]);
  return pairs.find((pair) => pair.every((name) => lookUp(scene, name).length)) ?? pairs[0];
}

const placesIn = (key, { runs = [], holds = [] }) => [
  ...[holds].flat().map((row) => ({ key, row })),
  ...[runs].flat().map((line) => ({ key, line })),
];

/** Everything in a scene that this name means: { key }, { key, row } or { key, line }. */
function lookUp(scene, name) {
  if (scene[name]) return [{ key: name }];
  const inside = Object.entries(scene)
    .filter(([key, value]) => kindOf(key, value) === 'plate')
    .flatMap(([key, value]) => placesIn(key, value));
  return inside.filter(
    ({ key, row, line }) => (row ?? line) === name || `${key}/${row ?? line}` === name,
  );
}

export const mean = (scene, name) => lookUp(scene, name)[0] ?? null;

/** What a name means here, or null; the author is told what is wrong with it. `asked`: what asks for it. */
export function findIn(board, scene, name, asked) {
  const found = lookUp(scene, String(name));
  if (found.length > 1)
    problem(
      `${quote(name)} is on ${board.title} ${found.length} times`,
      `write ${found.map(({ key, row, line }) => quote(`${key}/${row ?? line}`)).join(' or ')}`,
    );
  if (found.length) return found[0];
  problem(
    asked
      ? `${quote(asked)} asks for ${quote(name)}, and that is not on ${board.title}`
      : `${board.title} has no ${quote(name)} now`,
    `it has ${near(String(name), namesOf(scene)).map(quote).join(', ')}`,
  );
  return null;
}

const namesOf = (scene) =>
  Object.entries(scene).flatMap(([key, value]) => [
    key,
    ...(kindOf(key, value) === 'plate' ? placesIn(key, value).map((x) => x.row ?? x.line) : []),
  ]);

/** The ways that are there: those of which both ends are. */
export const waysIn = (scene) =>
  Object.keys(scene)
    .filter(isWay)
    .flatMap((key) => {
      const [from, to] = endsOf(scene, key).map((name) => mean(scene, name));
      return from && to ? [{ key, from, to }] : [];
    });

/** How many of its lines a program has run: a number, or the last one of them by its words. */
export function ranOf(key, { runs = [], ran = 0 }) {
  if (typeof ran === 'number') return Math.min(ran, runs.length);
  const i = runs.indexOf(ran);
  if (i < 0)
    problem(
      `${quote(key)} has no line ${quote(ran)}`,
      `its lines are ${runs.map(quote).join(', ')}`,
    );
  return i + 1;
}
