// How high the rows of a table are, and where its first row begins.

import { centred } from '../shared/order.js';

const HEADER_PX = 68;
const ROW_PX = 66;
const GAP_ROW_PX = 44;
/** Of each line below the first one in a cell; and the air that a row of several lines has besides. */
const LINE_PX = 50;
const AIR_PX = 14;
/** The thick lower edge of the card round the rows. */
export const DEPTH_PX = 8;

/** `lines`: of its fullest cell. */
export function rowHeight({ head, gap, lines = 1 }) {
  if (gap) return GAP_ROW_PX;
  const more = lines > 1 ? (lines - 1) * LINE_PX + AIR_PX : 0;
  return (head ? HEADER_PX : ROW_PX) + more;
}

export const rowsHeight = (rows) => rows.reduce((sum, r) => sum + rowHeight(r), 0);

/** Where it begins in its room: at the top, or in the middle when only some rows were kept. */
export function heightOfHead(table, h, rows, since) {
  return centred(table, since) ? Math.max(0, h - rowsHeight(rows) - DEPTH_PX) / 2 : 0;
}
