// The scenes of a board: what an author writes of a thing, what a name means, and the next scene out of the last one.

import { isOptions, known, problem } from '../../part/index.js';
import { near, quote } from '../../problems.js';

/** What a thing is says its first word; without one of these it is a plate. */
const KINDS = ['card', 'words', 'bar', 'cells', 'code', 'draw'];
const PLACE = ['at', 'x', 'y'];
/** What each kind takes. A drawing also takes numbers of its own. */
const TAKES = {
  plate: [...PLACE, 'w', 'h', 'name', 'icon', 'sub', 'runs', 'ran', 'holds', 'state', 'as'],
  card: ['card', 'in', ...PLACE, 'sub', 'state', 'as'],
  words: ['words', ...PLACE, 'size', 'as'],
  bar: ['bar', ...PLACE, 'w', 'name', 'sub', 'as'],
  cells: ['cells', 'of', ...PLACE, 'as'],
  code: ['code', ...PLACE, 'size'],
  way: ['state', 'as'],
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
    else if (isKnown(board, key, given, before)) after[key] = merged(key, before[key], given);
  }
  for (const [key, value] of Object.entries(after))
    if (kindOf(key, value) === 'card' && value.in !== undefined)
      if (!findIn(board, after, value.in, key)) delete after[key];
  return after;
}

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
  return known(value, TAKES[kind], `${quote(key)}, a ${kind} on a board,`);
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
