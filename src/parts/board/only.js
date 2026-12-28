// Of a board only the things of one sentence, for a picture of their own in which they are whole and large.

import { rig } from '../../part/index.js';
import { planFamily } from './family.js';
import { cellOf } from './grid.js';
import { findIn, isWay, kindOf, mean, waysIn } from './scenes.js';

/** Two that only touch stand beside each other. */
const TOUCH_PX = 8;

/** What stands on a board now under these names, with all that is in it and the ways between them. */
export function onlyThese(board, names) {
  const { scene } = board;
  const found = names.map((name) => findIn(board, scene, name)).filter(Boolean);
  const keys = new Set(found.map(({ key }) => holderOf(scene, key)));
  const things = Object.entries(scene).filter(
    ([key]) => !isWay(key) && keys.has(holderOf(scene, key)),
  );
  const ways = waysIn(scene)
    .filter(({ from, to }) => [from, to].every(({ key }) => keys.has(holderOf(scene, key))))
    .map(({ key }) => [key, scene[key]]);
  return Object.fromEntries([...closeUp(board, things), ...ways]);
}

/** The key of a thing, or of the plate in which it is. */
function holderOf(scene, key) {
  const home = scene[key].in;
  return home === undefined ? key : mean(scene, home).key;
}

/** Their columns and rows, without those that nothing stands in now. */
function closeUp(board, things) {
  const isAtFoot = ([key, { at, x, y }]) =>
    kindOf(key, board.scene[key]) === 'words' && !at && x === undefined && y === undefined;
  const standing = things.filter((one) => one[1].in === undefined && !isAtFoot(one));
  const spans = standing.every(([, { at }]) => at) ? cellSpans(standing) : pxSpans(board, standing);
  const lines = Object.fromEntries(['w', 'h'].map((axis) => [axis, linesOf(spans, axis)]));
  return things.map(([key, value]) => {
    const span = spans.get(key);
    if (!span) return [key, value];
    const { x, y, ...rest } = value;
    if (!value.at && kindOf(key, value) === 'plate')
      for (const side of ['w', 'h']) delete rest[side];
    return [key, { ...rest, at: ['w', 'h'].map((axis) => lines[axis](span[axis])) }];
  });
}

const cellSpans = (things) =>
  new Map(
    things.map(([key, value]) => {
      const { w, h } = cellOf(value);
      return [key, { w: [w[0], w[1] + 1], h: [h[0], h[1] + 1] }];
    }),
  );

/** What has px of its own stands in no column: where it stands on the screen says it. */
function pxSpans(board, things) {
  planFamily(board.family, rig.film.pen());
  const { boxes, cards } = board.plan.scenes.at(-1);
  return new Map(
    things.map(([key]) => {
      const { x, y, w, h } = boxes.get(key) ?? { ...cards.get(key), h: 1 };
      return [key, { w: [x, x + w - TOUCH_PX], h: [y, y + h - TOUCH_PX] }];
    }),
  );
}

/** As many columns as stand side by side; gives the one of a span, or the first and the last that it is over. */
function linesOf(spans, axis) {
  const lines = [];
  for (const span of [...spans.values()].map((one) => one[axis]).sort((a, b) => a[1] - b[1]))
    if (!lines.length || span[0] >= lines.at(-1)[1]) lines.push(span);
  return ([from, to]) => {
    const all = lines.flatMap(([a, b], i) => (a < to && b > from ? [i + 1] : []));
    return all.length > 1 ? [all[0], all.at(-1)] : all[0];
  };
}
