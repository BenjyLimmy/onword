// The part aside: a remark under a machine, on its lane.

import { clamp, part } from '../../part/index.js';
import { HOLD_AT_HEAD } from './heads.js';

const STYLE = { size: 's', weight: 600 };
/** The words of a note are so wide at most, or this when that makes them one line. */
const WIDTH_PX = 420;
const ONE_LINE_PX = 580;

export const note = part('aside', {
  args: ['text'],
  main: 'text',
  holds: HOLD_AT_HEAD,
  ownLabel: true,
  framed: true,
  hidden: ['old', 'row', 'high', 'label'],
  props: { text: ['text', ''], old: ['amount', 0], row: ['fixed', 0], high: ['fixed', 1] },
  dim: (s) => 0.4 * s.old,
  rect(pen, s, up) {
    const { w, h } = noteSize(pen, s.text);
    const x = up.xs[up.lanes.indexOf(this.of)];
    return {
      x: clamp(x - w / 2, 0, Math.max(0, up.w - w)),
      y: up.top + (s.row + s.high / 2) * up.step - h / 2,
      w,
      h,
    };
  },
  draw(pen, s) {
    pen.rect(0, 0, s.w, s.h, {
      fill: s.hue ? `${s.hue}.soft` : 'sunk',
      stroke: s.hue ? s.tone.line : 'rim',
      width: 'thin',
      radius: 'm',
    });
    const style = styleFor(pen, s.text);
    const { h } = pen.blockSize(s.text, style);
    pen.block(s.text, s.w / 2, (s.h - h) / 2, { ...style, fill: s.hue ? s.ink : 'ink' });
  },
  reads() {
    return this.text.split(/\s+/).length;
  },
});

export const isNote = (kid) => kid.def === note.def;

const styleFor = (pen, text) => ({
  ...STYLE,
  width: pen.measure(text, STYLE) <= ONE_LINE_PX ? ONE_LINE_PX : WIDTH_PX,
});

export function noteSize(pen, text) {
  const { w, h } = pen.blockSize(text, styleFor(pen, text));
  return { w: w + 48, h: Math.max(72, h + 28) };
}
