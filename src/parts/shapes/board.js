// What a board of shapes knows of all its shapes at once.

import { rig } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { boundsOf } from './points.js';

/** For `holds` of what is drawn to scale. */
export const HOLD_ON_BOARD = 'hold it at a place on the board: g.at(0, -2).hold(part)';

/** What the board works out for the moment the clock stands at, once for each. */
export function valuesNow(board) {
  const { film } = rig;
  film.place(board);
  const s = board.read();
  if (s.X && board.mappedAt === clock.id) return s;
  const { w, h } = film.place(board);
  s.w = w;
  s.h = h;
  board.def.live.call(board, film.pen(), s);
  board.mappedAt = clock.id;
  return s;
}

/** How far the shapes that were ever made reach, in units: what counts as a long way. */
export function reachOf(board) {
  const own = board.pieces.filter((node) => node.geometry && node.def !== board.def.region.def);
  const points = own.flatMap((shape) => {
    const { x, y } = shape.end();
    const { rings } = shape.def.outline.call(shape, shape.read());
    return rings.flat().map((point) => [point[0] + x, point[1] + y]);
  });
  const { x0, y0, x1, y1 } = boundsOf(points);
  return Math.max(1e-6, x1 - x0, y1 - y0);
}

/**
 * Takes a new shape in, unseen until it is added; the words it
 * was made with go to its middle, those of a segment beside it.
 */
export function takeIn(board, shape) {
  shape.owner = board;
  shape.maker = board;
  shape.board = board;
  shape.seen.first = 0;
  board.setKids([...board.kids, shape]);
  const { firstLabel: label, tracks } = shape;
  if (label !== undefined) {
    const words = shape.sideNode(shape.def.name === 'segment' ? 1 : 'center');
    words.tracks.text.first = label?.isValue ? () => label.now : label;
    if (typeof label === 'string') tracks.name.first ??= label;
  }
  return shape;
}
