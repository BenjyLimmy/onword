// Over the bars of a row a brace round a stretch of it, and under them the signs at single moments.

import { clamp, part } from '../../part/index.js';
import { quote } from '../../problems.js';
import { contentsNow } from '../shared/content.js';
import { tint } from '../shared/tint.js';
import { piece } from './piece.js';
import { SCREEN, sized } from './plan.js';

/** The words over a brace, at growth 1. */
export const BRACE_STYLE = { size: 54, weight: 700 };
const LEG_PX = 26;
const LINE_PX = 9;
/** From a brace to its bar, and up to its words. */
const GAP_PX = { bar: 10, words: 6 };
/** What a brace takes over the bars, and the signs under them. */
export const BRACE_PX = LEG_PX + GAP_PX.bar + GAP_PX.words + BRACE_STYLE.size;
export const SIGN = { r: 12, stem: 12, w: 7, px: 40 };
/** A sign comes in this share of the axis before its moment. */
const COMES = 0.012;
/** The dots with which a brace goes on after the axis. */
const DOTS_PX = [44, 24, 4];

export const brace = part('brace of a timeline', {
  ...piece,
  args: ['from', 'to', 'words'],
  main: 'words',
  nameless: true,
  hidden: ['label', 'from', 'to'],
  props: { from: ['number', 0], to: ['number', 1], words: ['text', ''] },
  ring: [8, 4],
  get: {
    title() {
      return quote(this.text || this.key);
    },
  },
  rect(_pen, s, { plan, middle }) {
    const [x0, x1] = [s.from, s.to].map((v) => plan.x(clamp(v, plan.from, plan.to)));
    const h = BRACE_PX * plan.growth;
    this.left = x0;
    return {
      x: x0,
      y: middle - plan.high / 2 - h,
      w: Math.max(8, x1 - x0),
      h: h - GAP_PX.bar * plan.growth,
    };
  },
  draw(pen, s, { plan }) {
    const { growth: g } = plan;
    const [y, leg, width] = [s.h - LEG_PX * g, LEG_PX * g, LINE_PX * g];
    const stroke = tint(s.as, (hue) => (hue ? `${hue}.line` : 'ink'));
    const goesOn = s.to > plan.to + 1e-6;
    const half = width / 2;
    const points = [
      [half, y + leg],
      [half, y],
      ...(goesOn
        ? [[Math.max(half, s.w - 66 * g), y]]
        : [
            [s.w - half, y],
            [s.w - half, y + leg],
          ]),
    ];
    pen.poly(points, { stroke, width, radius: 10 * g });
    if (goesOn) for (const px of DOTS_PX) pen.circle(s.w - px * g, y, half, { fill: stroke });
    const style = { ...sized(BRACE_STYLE, plan), align: 'center' };
    const fill = tint(s.as, (hue) => (hue ? `${hue}.ink` : 'ink'));
    for (const [text, alpha] of contentsNow(s.words)) {
      // words that are wider than their brace stay in the picture
      const wide = pen.measure(text, style) / 2 + 16;
      const x = clamp(this.left + s.w / 2, wide, SCREEN.w - wide) - this.left;
      const at = y - half - GAP_PX.words * g - style.size * 0.45;
      pen.group({ alpha }, () => pen.text(text, x, at, { ...style, fill }));
    }
  },
});

/** Each sign hangs under the bars at its moment, from the time on at which that is reached. */
export function drawSigns(pen, signs, { plan, middle, now }) {
  const { growth: g } = plan;
  const y = middle + plan.high / 2;
  for (const at of signs ?? []) {
    if (at < plan.from || at > plan.to) continue;
    const share = clamp((now - at) / (COMES * (plan.to - plan.from)) + 1);
    if (share <= 0) continue;
    const x = plan.x(at);
    pen.group({ x, y, scale: share }, () => {
      pen.rect((-SIGN.w / 2) * g, -2, SIGN.w * g, SIGN.stem * g + 4, { fill: 'ink' });
      pen.circle(0, (SIGN.stem + SIGN.r) * g, SIGN.r * g, { fill: 'ink' });
    });
  }
}
