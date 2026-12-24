// The part call: one message with its arrow.

import { clamp, mix, panel, part, smooth } from '../../part/index.js';
import { LOCKED_PX } from '../shared/message.js';
import { arrowOf, drawArrow } from './arrow.js';
import { HOLD_AT_HEAD } from './heads.js';
import { LOAD_PX, WORD_STYLE } from './measures.js';

const LOCKED_HEIGHT_PX = 72;
const WORD_HEIGHT_PX = 50;

/** Its own box is the word; the arrow it draws around it. `go` 0..1: how far the arrow has come. */
export const call = part('call', {
  args: ['text'],
  main: 'text',
  holds: HOLD_AT_HEAD,
  carrier: true,
  ownLabel: true,
  enters: 0.25,
  hidden: ['go', 'old', 'row', 'high', 'locked', 'lost', 'back', 'label'],
  props: {
    text: ['text', ''],
    go: ['number', 1],
    old: ['amount', 0],
    row: ['fixed', 0],
    high: ['fixed', 1],
    locked: ['fixed', false],
    lost: ['fixed', false],
    back: ['fixed', false],
  },
  size(pen, s) {
    const load = s.kids?.[0];
    if (load) {
      const k = scaleToFit(load, s.high);
      return { w: load.w * k, h: load.h * k };
    }
    if (s.locked) return { w: LOCKED_PX, h: LOCKED_HEIGHT_PX };
    return { w: pen.measure(s.text, WORD_STYLE), h: WORD_HEIGHT_PX };
  },
  arrange(_pen, s) {
    return s.kids.map((kid) => {
      const k = Math.min(s.w / kid.w, s.h / kid.h);
      return { x: 0, y: 0, w: kid.w * k, h: kid.h * k, k };
    });
  },
  dim: (s) => 0.4 * s.old,
  rect(pen, s, up) {
    const { y, begin, dir, rest } = arrowOf(this, s, up);
    const { w, h } = roomOf(this, pen, s);
    if (!this.load && !s.locked) return { x: rest - w / 2, y: y - 34 - h / 2, w, h };
    // it leaves with the arrow, comes to rest with it, and stays where no lane runs through it
    const from = begin + dir * (w / 2 + 6);
    const x = (rest - from) * dir <= 0 ? rest : mix(from, rest, s.go);
    return { x: x - w / 2, y: y - h / 2, w, h };
  },
  draw(pen, s, up) {
    const arrow = arrowOf(this, s, up);
    const room = this.def.rect.call(this, pen, s, up);
    const stroke = s.hue ? s.tone.line : 'ink';
    // away from its row (it turns into something, or opens elsewhere) it is only its word
    const alpha = 1 - clamp(awayFromRow(this, room) / 20);
    pen.group({ x: -room.x, y: arrow.y - room.y, alpha }, () => drawArrow(pen, s, arrow, stroke));
    if (this.load || this.kids.length) return;
    if (s.locked) drawLock(pen, s);
    else drawWord(pen, s, arrow, room);
  },
});

export const isCall = (kid) => kid.def === call.def;

function scaleToFit(load, rows) {
  const high = rows > 1 ? LOAD_PX.inTwoRows : LOAD_PX.inOneRow;
  return Math.min(1, LOAD_PX.w / load.w, high / load.h);
}

function roomOf(node, pen, s) {
  if (node.load) return node.naturalSize;
  if (s.locked) return { w: LOCKED_PX, h: LOCKED_HEIGHT_PX };
  return { w: Math.max(20, pen.measure(s.text, WORD_STYLE)), h: WORD_HEIGHT_PX };
}

function awayFromRow(node, room) {
  const whole = node.home.parent.placement;
  if (!whole) return 0;
  const { x, y, k } = whole;
  return Math.hypot(node.placement.x - x - room.x * k, node.placement.y - y - room.y * k);
}

function drawLock(pen, s) {
  const { x, y } = panel(pen, s, 0, 0, s.w, s.h, { radius: 18 });
  pen.icon('lock', x, y, 46, { stroke: s.tone.text });
}

/** The word comes when the arrow gets to it. */
function drawWord(pen, s, { begin, end, dir, rest }, { w }) {
  const before = (rest - (dir * w) / 2 - begin) * dir;
  const first = clamp(before / Math.max(1, (end - begin) * dir), 0, 0.6);
  const alpha = smooth(clamp((s.go - first) / 0.3));
  if (alpha <= 0) return;
  const style = { ...WORD_STYLE, align: 'center', fill: s.hue ? s.ink : 'ink' };
  pen.group({ alpha }, () => pen.text(s.text, s.w / 2, s.h / 2, style));
}
