// Where the rows of a table are at a frame, and drawing what is behind them.

import { clamp, panel } from '../../part/index.js';
import { followMembers, present } from '../shared/order.js';
import { colourShare } from '../shared/tint.js';
import { PAD_PX } from './columns.js';
import { DEPTH_PX, heightOfHead, rowHeight, rowsHeight } from './heights.js';

/** Puts into `s` how `high` the table is, how much room is `over` it, the height of its `head`, and its `rows` from top to bottom. */
export function followTable(table, s) {
  s.high = followMembers(table, s.t, rowsHeight) + DEPTH_PX;
  s.over = followMembers(table, s.t, (kids, since) => heightOfHead(table, s.h, kids, since));
  s.head = rowHeight(table.kids.find((r) => r.head));
  s.rows = present(table, s.t).map((kid) => {
    const box = s.of(kid);
    const own = kid.read();
    const colour = colourShare(own.as);
    kid.frame = {
      t: s.t,
      x: 3 - box.x,
      y: s.over + 3 - box.y,
      w: s.w - 6,
      h: s.high - DEPTH_PX - 6,
    };
    for (const word of kid.kids) word.strong = colour;
    return { at: box.y - s.over, a: box.a, lift: own.lift, colour };
  });
  s.rows.sort((a, b) => a.at - b.at);
}

export function drawTable(pen, s) {
  const y = s.over;
  panel(pen, s, 0, y, s.w, s.high, { deep: DEPTH_PX });
  pen.line(3, y + s.head, s.w - 3, y + s.head, {
    stroke: 'line',
    width: 'thin',
    cap: 'flat',
  });
  let before = null;
  for (const now of s.rows) {
    if (before) drawLineBetween(pen, s, before, now);
    if (!now.lift) before = now;
  }
}

/** Not beside a coloured row, and not under one that is carried. */
function drawLineBetween(pen, s, before, now) {
  const alpha =
    Math.min(now.a, before.a) *
    clamp((now.at - s.head) / 30) *
    (1 - now.lift) *
    (1 - now.colour) *
    (1 - before.colour);
  if (alpha <= 0.01) return;
  const y = s.over + now.at + 1;
  pen.group({ alpha }, () =>
    pen.line(PAD_PX, y, s.w - PAD_PX, y, { stroke: 'line', width: 'hair', cap: 'flat' }),
  );
}
