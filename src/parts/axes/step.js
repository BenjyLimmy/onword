// The part `step`: one along, one up, with their numbers.
import { amount, clamp, LAST, mix, part, rig, smooth } from '../../part/index.js';
import { withUnit } from '../shared/numbers.js';
import { turning, writeKept } from '../shared/readings.js';
import { drawnShare, WORD_STYLE } from '../shared/strokes.js';
import { checkedPair } from './ends.js';
import { HOLD_AT_PLACE, plotRect, titleGetters, windowNow } from './piece.js';
import { halfWidth } from './piece-words.js';
import { findWay, WAYS } from './step-way.js';
import { EDGE_FADE_PX } from './ticks.js';

const DOT_CLEARANCE_PX = 20;

/** A way too short to be read against has no number. */
const hasRoom = (px) => smooth(clamp((px - 28) / 28));

/**
 * The height that the words of a dot take when they
 * hang into the corner of the step that ends there.
 */
function takenByWords(end, up) {
  if (!end?.below || !end.def.words || !(rig.film.presence(end) > 0)) return 0;
  return 50 * amount(end.def.words.call(end, end.read(), up)?.text);
}

export const step = part('step', {
  holds: HOLD_AT_PLACE,
  args: ['p', 'q'],
  layer: 4,
  ownLabel: true,
  enter: 'draw',
  leaves: LAST.state,
  ring: [16, 16],
  sizes: false,
  hidden: ['nth', 'many', 'label'],
  props: {
    p: 'point',
    q: 'point',
    across: 'text',
    up: 'text',
    digits: 'fixed',
    nth: ['fixed', 0],
    many: ['fixed', 1],
  },
  enters() {
    return this.now.many > 1 ? 'long' : LAST.enter;
  },
  rect: plotRect,
  placeNow() {
    const { p, q } = this.read();
    const [x0, y0] = p.at();
    const [x1, y1] = q.at();
    return [(x0 + x1) / 2, (y0 + y1) / 2];
  },
  find(name) {
    return findWay(this, name);
  },
  keys: () => WAYS,
  counts() {
    const { p, q } = this.read();
    const [x0, y0] = p.at();
    const [x1, y1] = q.at();
    return { x: x1 - x0, y: y1 - y0 };
  },
  body() {
    const [x0, y0, x1, y1] = this.corners(windowNow(this));
    return [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)];
  },
  draw(pen, s, up) {
    const [x0, y0, x1, y1] = this.corners(up);
    const [shareOfAll, alpha] = drawnShare(this, s);
    const share = clamp(shareOfAll * s.many - s.nth);
    const isOneOfMany = s.many > 1;
    const w = Math.abs(x1 - x0);
    const h = Math.abs(y1 - y0);
    const gapAtStart = isOneOfMany && s.nth ? 0 : Math.min(DOT_CLEARANCE_PX, w / 3);
    const gapAtEnd = isOneOfMany ? 0 : Math.min(DOT_CLEARANCE_PX, h / 3);
    const start = x0 + (Math.sign(x1 - x0) || 1) * gapAtStart;
    const end = y1 - (Math.sign(y1 - y0) || 1) * gapAtEnd;
    const style = { stroke: s.hue ? s.tone.line : 'ink', width: 7, cap: 'round' };
    pen.group({ alpha }, () => {
      if (w > 6 && share > 0) pen.line(start, y0, mix(start, x1, clamp(share * 2)), y0, style);
      if (h > 6 && share > 0.5) pen.line(x1, y0, x1, mix(y0, end, clamp(share * 2 - 1)), style);
      this.numberPlaces(up).forEach((number, i) => {
        const there = number.a * clamp(share * 4 - (i ? 3 : 1));
        if (there <= 0) return;
        const look = { ...WORD_STYLE, align: number.align, halo: 'ground', fill: s.ink };
        pen.group({ alpha: there }, () => pen.text(number.text, number.x, number.y, look));
      });
    });
  },
  get: {
    ...titleGetters,
    across() {
      return this.def.counts.call(this).x;
    },
    up() {
      return this.def.counts.call(this).y;
    },
  },
  verbs: {
    to(p, q, options) {
      const [from, to] = checkedPair(this.owner, p, q, 'a step');
      return from ? this.goThere({ p: from, q: to }, options) : this;
    },
    /** The two numbers: under the way along and beside the way up. */
    numberPlaces(up) {
      return [numberAlong(this, up), numberUp(this, up)];
    },
    corners(up) {
      const { p, q } = this.read();
      return [p.at(), q.at()].flatMap(([x, y]) => [up.toX(x) - up.x0, up.toY(y) - up.y1]);
    },
  },
});

function numberAlong(node, up) {
  const s = node.read();
  const { x } = node.def.counts.call(node);
  const [x0, y0, x1, y1] = node.corners(up);
  return {
    text: s.across ?? turning(node, () => withUnit(writeKept(node, 'x', x), up.xUnit)),
    a: s.across === false ? 0 : hasRoom(Math.abs(x1 - x0)),
    x: (x0 + x1) / 2,
    y: y0 + (y1 <= y0 ? 34 : -34),
    align: 'center',
  };
}

function numberUp(node, up) {
  const s = node.read();
  const { y } = node.def.counts.call(node);
  const [x0, y0, x1, y1] = node.corners(up);
  const text = s.up ?? turning(node, () => withUnit(writeKept(node, 'y', y), up.yUnit));
  const isShown = text !== false;
  const goesRight = x1 >= x0;
  const plotWide = up.x1 - up.x0;
  const width = isShown ? 2 * halfWidth(rig.film.pen(), text) : 0;
  const outside = clamp(Math.max(-x1, x1 - plotWide) / EDGE_FADE_PX);
  const tooWide = smooth(clamp(((goesRight ? x1 - plotWide : -x1) + 28 + width) / 8));
  // no room beside the way up: the number goes to the other side of it, never over it
  const isTurned = tooWide > 0.5;
  const isRight = goesRight === !isTurned;
  const high = Math.abs(y1 - y0);
  const direction = Math.sign(y0 - y1);
  const taken = takenByWords(s.q.node, up);
  return {
    text,
    a: isShown ? hasRoom(high - taken) * (1 - outside) * Math.abs(1 - 2 * tooWide) : 0,
    x: x1 + (isRight ? 20 : -20),
    y: isTurned
      ? y0 - direction * Math.max(34, high * 0.28)
      : (y0 + y1) / 2 + (direction > 0 ? taken / 2 : 0),
    align: isRight ? 'left' : 'right',
  };
}
