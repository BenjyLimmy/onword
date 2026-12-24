// The part `area`: what lies under a curve, down to the axis or to a second curve, and its size.
import { amount, clamp, isOptions, LAST, mix, part, smooth } from '../../part/index.js';
import { wordsOrNumber, writeKept } from '../shared/readings.js';
import { drawnShare, paler, WORD_STYLE } from '../shared/strokes.js';
import { curvePieces } from './curve-geometry.js';
import { HOLD_AT_PLACE, plotRect, titleGetters, windowNow } from './piece.js';
import { halfWidth } from './piece-words.js';

const SIMPSON_STEPS = 400;

/** The integral of fn from a to b; where it has no value it counts as 0. */
function integral(fn, a, b) {
  const h = (b - a) / SIMPSON_STEPS;
  let sum = 0;
  for (let i = 0; i <= SIMPSON_STEPS; i++) {
    const y = fn(a + i * h);
    const isEnd = i === 0 || i === SIMPSON_STEPS;
    const weight = i % 2 ? 4 : 2;
    sum += (Number.isFinite(y) ? y : 0) * (isEnd ? 1 : weight);
  }
  return (sum * h) / 3;
}

/** The shape of an area for each piece of the curve over it. */
function outlines(s, up, from, to, lower) {
  const xAt = (px) => up.x[0] + (px / (up.x1 - up.x0)) * (up.x[1] - up.x[0]);
  const floor = up.toY(lower(0)) - up.y1;
  return curvePieces(s.under.read().fn, up, from, to).map((top) => {
    const start = top[0][0];
    const end = top.at(-1)[0];
    const bottom = s.over
      ? curvePieces(lower, up, xAt(start), xAt(end)).flat()
      : [
          [start, floor],
          [end, floor],
        ];
    return [...bottom, ...[...top].reverse()];
  });
}

export const area = part('area', {
  holds: HOLD_AT_PLACE,
  args: ['a', 'b'],
  layer: 1,
  ownLabel: true,
  enter: 'draw',
  leaves: LAST.state,
  sizes: false,
  props: { a: 'number', b: 'number', under: 'fixed', over: 'fixed', show: 'text', digits: 'fixed' },
  enters() {
    return 0.8;
  },
  rect: plotRect,
  placeNow() {
    const s = this.read();
    const x = (s.a + s.b) / 2;
    return [x, (s.under.read().fn(x) + this.lowerCurve(s)(x)) / 2];
  },
  counts() {
    return { total: this.total };
  },
  body() {
    const s = this.read();
    const up = windowNow(this);
    const from = Math.min(s.a, s.b);
    const to = Math.max(s.a, s.b);
    const heights = (fn) =>
      curvePieces(fn, up, from, to)
        .flat()
        .map(([, y]) => y);
    const lower = s.over ? heights(this.lowerCurve(s)) : [up.toY(0) - up.y1];
    const ys = [...lower, ...heights(s.under.read().fn)].map((y) => clamp(y, 0, up.y0 - up.y1));
    const [x0, x1] = [from, to].map((v) => clamp(up.toX(v) - up.x0, 0, up.x1 - up.x0));
    return [x0, Math.min(...ys), x1 - x0, Math.max(...ys) - Math.min(...ys)];
  },
  draw(pen, s, up) {
    const [share, alpha] = drawnShare(this, s);
    const upper = s.under.read().fn;
    const lower = this.lowerCurve(s);
    const from = Math.min(s.a, s.b);
    const to = mix(from, Math.max(s.a, s.b), share);
    pen.group({ alpha }, () => {
      for (const outline of outlines(s, up, from, to, lower)) {
        pen.poly(outline, { fill: paler(s.tone.line, 0.2), closed: true });
      }
      for (const v of [from, to]) {
        if (v < up.x[0] || v > up.x[1] || !Number.isFinite(upper(v))) continue;
        const x = up.toX(v) - up.x0;
        const edge = { stroke: s.tone.line, width: 'thin', cap: 'flat' };
        pen.line(x, up.toY(lower(v)) - up.y1, x, up.toY(upper(v)) - up.y1, edge);
      }
      const text = wordsOrNumber(this, s, () => writeKept(this, 'total', this.total));
      const there = amount(text) * clamp(share * 4 - 3);
      if (there <= 0) return;
      const [x, y, w, h] = this.def.body.call(this);
      const room = Math.min(w - halfWidth(pen, text) * 2, h - 44);
      const look = { ...WORD_STYLE, align: 'center', fill: s.ink };
      pen.group({ alpha: there * smooth(clamp((room + 20) / 20)) }, () =>
        pen.text(text, x + w / 2, y + h - Math.min(h / 2, 70), look),
      );
    });
  },
  get: {
    ...titleGetters,
    /** The size of the area in units of the two axes: under the x axis it counts down. */
    total(s) {
      const upper = s.under.read().fn;
      const lower = this.lowerCurve(s);
      return integral((x) => upper(x) - lower(x), s.a, s.b);
    },
  },
  verbs: {
    /** The end, or both ends. */
    to(...ends) {
      const options = isOptions(ends.at(-1)) ? ends.pop() : undefined;
      const [a, b] = ends;
      return this.goThere(b === undefined ? { b: a } : { a, b }, options);
    },
    lowerCurve(s) {
      return s.over ? s.over.read().fn : () => 0;
    },
  },
});
