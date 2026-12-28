// Boards that are like each other: planned together, so that their columns, rows and letters are the same.

import { chainOf, Node, parentAt, problem, rig } from '../../part/index.js';
import { quote } from '../../problems.js';
import { LETTERS } from './grid.js';
import { liftWhatIsPassed } from './passing.js';
import { planBoard } from './plan.js';
import { layerOf } from './scenes.js';

/** `like`: a board that this one takes after; `letters`: how large the words are on both. */
export function joinFamily(board, { like, letters }) {
  const isBoard = like instanceof Node && like.def === board.def;
  if (like !== undefined && !isBoard)
    problem(`a board cannot be like ${quote(like)}`, 'write { like: map }, with another board');
  board.family = isBoard ? like.family : { boards: [] };
  board.family.boards.push(board);
  if (letters === undefined) return;
  if (!(letters >= LETTERS.least && letters <= LETTERS.most)) {
    problem(
      `a board cannot have letters: ${quote(letters)}`,
      `write a number from ${LETTERS.least} to ${LETTERS.most}: with 1 a name is 48 px high`,
    );
    return;
  }
  board.family.letters ??= letters;
}

/** The columns stay the same all through the film: they are worked out from all scenes that there are. */
export function planFamily(family, pen, isLast = false) {
  const { boards, planned, letters, isClose } = family;
  const count = boards.reduce((sum, { scenes }) => sum + scenes.length, 0);
  if (!isLast && planned?.film === rig.film && planned.count === count) return;
  const scenes = boards.flatMap((board) =>
    board.scenes.map((scene, i) => ({
      ...scene,
      isFirst: i === 0,
      isToThink: isLast && isThoughtOver(board, i),
    })),
  );
  const guests = (key) => largest(boards.map((board) => guestSize(board, key)).filter(Boolean));
  const plan = planBoard(pen, scenes, { guests, letters, isClose });
  let from = 0;
  for (const board of boards) {
    const until = from + board.scenes.length;
    board.plan = { ...plan, scenes: plan.scenes.slice(from, until) };
    from = until;
    giveBoxes(board);
    liftWhatIsPassed(pen, board.passings, board.plan);
    sortByLayer(board);
  }
  family.planned = { film: rig.film, count };
}

/** Whether a board is in the picture at t, by itself or in what stands there. */
function isShownAt(board, t) {
  const top = chainOf(board, (node) => parentAt(node, t)).at(-1);
  return rig.film.pictures.findLast((picture) => picture.t <= t)?.root === top;
}

/** Whether the viewer gets time to think while this scene stands. */
function isThoughtOver(board, i) {
  const { scenes } = board;
  const until = scenes[i + 1]?.t ?? Infinity;
  return rig.film.rests.some(
    (rest) =>
      rest.isToThink &&
      rest.until > scenes[i].t &&
      rest.from < until &&
      isShownAt(board, rest.from),
  );
}

function guestSize({ guests }, key) {
  const one = guests?.get(key);
  return one && (one.naturalSize ?? one.kids[0]?.naturalSize);
}

const largest = (sizes) =>
  sizes.length
    ? { w: Math.max(...sizes.map(({ w }) => w)), h: Math.max(...sizes.map(({ h }) => h)) }
    : { w: 300, h: 200 };

/** Fills in the boxes that the things of each scene were promised. */
function giveBoxes({ scenes, plan }) {
  for (const [i, { boxes }] of scenes.entries())
    for (const [key, at] of boxes) {
      const { boxes: all, cards } = plan.scenes[i];
      const one = cards.get(key);
      const box = all.get(key);
      if (one) at.splice(0, 3, one.x, one.y, one.isBeside ? 1 : 0);
      else if (box && at.isPoint) at.splice(0, 3, box.x + box.w / 2, box.y + box.h / 2, 0);
      else if (box) at.splice(0, 4, box.x, box.y, box.w, box.h);
    }
}

function sortByLayer(board) {
  const sizeOf = ({ key }) => {
    const box = board.plan.scenes.map(({ boxes }) => boxes.get(key)).find(Boolean);
    return box ? box.w * box.h : 0;
  };
  board.ever = new Set(
    [...board.ever].sort((a, b) => layerOf(a.kind) - layerOf(b.kind) || sizeOf(b) - sizeOf(a)),
  );
}
