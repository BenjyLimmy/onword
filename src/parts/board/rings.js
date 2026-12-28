// The rings round several things of a board that are marked together.

import { Span } from '../../part/index.js';
import { areTogether, thingsIn } from './passing.js';

/** The box round these. */
function round(boxes) {
  const [x, y] = ['x', 'y'].map((side) => Math.min(...boxes.map((box) => box[side])));
  const right = Math.max(...boxes.map((box) => box.x + box.w));
  const low = Math.max(...boxes.map((box) => box.y + box.h));
  return { x, y, w: right - x, h: low - y };
}

/** Where a third thing would be in the ring round several, each of them gets a ring of its own. */
export function ringEach(board, film) {
  const isSpan = ({ target }) => target instanceof Span && target.owner === board;
  for (const mark of film.marks.filter(isSpan)) {
    const i = board.scenes.findLastIndex(({ t }) => t <= mark.from);
    const boxes = new Map(
      thingsIn(board.plan.scenes[Math.max(0, i)]).map(([key, , box]) => [key, box]),
    );
    const groups = groupsOf(board, mark.target.nodes, boxes);
    const own = [...groups.keys()].map((key) => boxes.get(key)).filter(Boolean);
    if (own.length < 2) continue;
    const ring = round(own);
    const isThird = ([key, box]) =>
      !groups.has(key) && areTogether(box, ring) && !own.some((one) => areTogether(box, one));
    if (![...boxes].some(isThird)) continue;
    const each = [...groups.values()].map((nodes) => ({ ...mark, target: new Span(board, nodes) }));
    film.marks.splice(film.marks.indexOf(mark), 1, ...each);
  }
}

/** What is marked, by the thing in which it is: a plate, its rows and the cards in it are one. */
function groupsOf(board, nodes, boxes) {
  const keyOf = (node) =>
    node.key ??
    [...board.things].find(([, { places }]) => [...(places?.values() ?? [])].includes(node))?.[0];
  const keys = new Map(nodes.map((node) => [node, keyOf(node)]));
  const plates = [...keys.values()].filter((key) => board.things.get(key)?.kind === 'plate');
  const isIn = (key, plate) =>
    key !== plate &&
    boxes.has(key) &&
    boxes.has(plate) &&
    areTogether(boxes.get(key), boxes.get(plate));
  return Map.groupBy(nodes, (node) => {
    const key = keys.get(node);
    return plates.find((plate) => isIn(key, plate)) ?? key;
  });
}
