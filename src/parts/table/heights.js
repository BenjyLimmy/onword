// How high the rows of a table are, and where its first row begins.

import { centred } from '../shared/order.js';

export const HEADER_PX = 68;
export const ROW_PX = 66;
const GAP_ROW_PX = 44;
/** The thick lower edge of the card round the rows. */
export const DEPTH_PX = 8;

export function rowHeight({ head, gap }) {
  if (head) return HEADER_PX;
  return gap ? GAP_ROW_PX : ROW_PX;
}

export const rowsHeight = (rows) => rows.reduce((sum, r) => sum + rowHeight(r), 0);

/** Where it begins in its room: at the top, or in the middle when only some rows were kept. */
export function heightOfHead(table, h, rows, since) {
  return centred(table, since) ? Math.max(0, h - rowsHeight(rows) - DEPTH_PX) / 2 : 0;
}
