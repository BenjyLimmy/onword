// The axis under the rows, with its marks. The moment of a line is written there too, over the marks beside it.

import { clamp, part } from '../../part/index.js';
import { piece } from './piece.js';
import { momentOf, SCREEN, sized, TICK_STYLE, ticksWithUnit } from './plan.js';

const TICK_PX = 14;
const WORDS_PX = 54;
const GAP_PX = 22;
/** So near the edge of the picture its words may stand. */
const ASIDE_PX = 28;
/** A line so close to a mark is told by that mark. */
const CLOSE_PX = 40;
const LINE = { stroke: 'muted', width: 5, cap: 'flat' };

export const axis = part('axis of a timeline', {
  ...piece,
  hidden: ['label'],
  props: {},
  rect: () => ({ x: 0, y: 0, ...SCREEN }),
  draw(pen, _s, up) {
    drawAxis(pen, up, this.timeline);
  },
});

/** `s`: how the timeline is now. */
function drawAxis(pen, s, timeline) {
  const { plan } = timeline;
  const marks = ticksWithUnit(plan);
  if (!marks.length) return;
  const y = plan.axisAt;
  pen.line(plan.left, y, plan.right, y, LINE);
  const moments = momentsOf(pen, s, timeline, marks);
  for (const { at, words, tail } of marks) {
    const box = boxOf(pen, plan, at, words, tail);
    const isOver = ({ x, w }) => box.x < x + w + GAP_PX && x < box.x + box.w + GAP_PX;
    const alpha = 1 - most(moments.filter(isOver));
    // a line at a mark takes its words over as they are
    const bold = most(
      timeline.pieces
        .filter((kid) => kid.isLine && isSame(kid.read().at, at))
        .map((kid) => ({ on: s.of(kid).a })),
    );
    pen.line(plan.x(at), y - TICK_PX, plan.x(at), y + TICK_PX, LINE);
    const fill = bold > 0 ? ['muted', 'ink', bold] : 'muted';
    pen.group({ alpha }, () =>
      pen.text(words + tail, box.x, y + WORDS_PX * plan.growth, {
        ...sized(TICK_STYLE, plan),
        align: 'left',
        fill,
      }),
    );
  }
  for (const { on, words, x } of moments)
    pen.group({ alpha: on }, () =>
      pen.text(words, x, y + WORDS_PX * plan.growth, {
        ...sized(TICK_STYLE, plan),
        weight: 800,
        align: 'left',
      }),
    );
}

const most = (list) => Math.max(0, ...list.map(({ on }) => on));
const isSame = (a, b) => Math.abs(a - b) < 1e-6;

/** The moments of the lines that no mark names. Two that are close to each other each give way a little. */
function momentsOf(pen, s, timeline, marks) {
  const { plan } = timeline;
  const list = [];
  for (const kid of timeline.pieces.filter(({ isLine }) => isLine)) {
    const [{ at }, { a: on }] = [kid.read(), s.of(kid)];
    const isNamed = marks.some((mark) => Math.abs(plan.x(mark.at) - plan.x(at)) < CLOSE_PX);
    if (on > 0 && !isNamed && !list.some((one) => isSame(one.at, at)))
      list.push({ at, on, words: momentOf(plan, at), ...boxOf(pen, plan, at, momentOf(plan, at)) });
  }
  list.sort((a, b) => a.at - b.at);
  for (const [i, one] of list.slice(1).entries()) {
    const before = list[i];
    const lacks = before.x + before.w + GAP_PX - one.x;
    if (lacks <= 0) continue;
    before.x -= (lacks / 2) * one.on;
    one.x += (lacks / 2) * before.on;
  }
  return list;
}

/** The number has its middle at the mark, and its unit stands behind it. */
function boxOf(pen, plan, at, words, tail = '') {
  const w = pen.measure(words, sized(TICK_STYLE, plan));
  const all = pen.measure(words + tail, sized(TICK_STYLE, plan));
  return { x: clamp(plan.x(at) - w / 2, ASIDE_PX, SCREEN.w - ASIDE_PX - all), w: all };
}
