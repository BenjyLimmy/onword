// The part `span`: a stretch of the x axis or of the y axis, as a bar that lies on it.
import { amount, clamp, isOptions, LAST, part, rig, smooth } from '../../part/index.js';
import { ownerOf } from '../shared/plot.js';
import { drawnShare, WORD_STYLE } from '../shared/strokes.js';
import { HOLD_AT_PLACE, plotRect, titleGetters, windowNow } from './piece.js';
import { halfWidth } from './piece-words.js';

const THICKNESS = 18;

export const span = part('span', {
  holds: HOLD_AT_PLACE,
  args: ['from', 'to'],
  layer: 3,
  ownLabel: true,
  ownMark: true,
  enter: 'draw',
  enters: 0.6,
  leaves: LAST.state,
  sizes: false,
  props: { from: 'number', to: 'number', on: ['fixed', 'x'] },
  rect: plotRect,
  placeNow() {
    const s = this.read();
    const middle = (s.from + s.to) / 2;
    const { x, y } = ownerOf(this).read();
    return s.on === 'y' ? [x[0], middle] : [middle, y[0]];
  },
  /** The bar in px of the plot. */
  barBox(s, up) {
    const w = up.x1 - up.x0;
    const h = up.y0 - up.y1;
    const isUpright = s.on === 'y';
    const [start, end] = [s.from, s.to]
      .map((v) => (isUpright ? clamp(up.toY(v) - up.y1, 0, h) : clamp(up.toX(v) - up.x0, 0, w)))
      .sort((a, b) => a - b);
    return isUpright
      ? { x: 0, y: start, w: THICKNESS, h: end - start }
      : { x: start, y: h - THICKNESS, w: end - start, h: THICKNESS };
  },
  body() {
    const bar = this.def.barBox.call(this, this.read(), windowNow(this));
    return [bar.x, bar.y, bar.w, bar.h];
  },
  /** Its words: over the bar, or beside it; never outside the plot. */
  wordsPlace(s, up) {
    const bar = this.def.barBox.call(this, s, up);
    const hw = halfWidth(rig.film.pen(), s.label);
    if (s.on === 'y') {
      return { x: THICKNESS + 18 + hw, y: clamp(bar.y + bar.h / 2, 24, up.y0 - up.y1 - 24), hw };
    }
    const farthest = Math.max(hw + 10, up.x1 - up.x0 - hw - 6);
    return { x: clamp(bar.x + bar.w / 2, hw + 10, farthest), y: bar.y - 34, hw };
  },
  draw(pen, s, up) {
    const bar = this.def.barBox.call(this, s, up);
    const [share, alpha] = drawnShare(this, s);
    const isUpright = s.on === 'y';
    const w = isUpright ? bar.w : bar.w * share;
    const h = isUpright ? bar.h * share : bar.h;
    const drawBar = (out, look) => {
      if ((isUpright ? bar.h : bar.w) <= 0.5) return;
      pen.rect(bar.x - out, bar.y - out, w + 2 * out, h + 2 * out, { radius: 5 + out, ...look });
    };
    pen.group({ alpha }, () => {
      if (s.marked) pen.group({ alpha: s.marked }, () => drawBar(8, { stroke: 'ink', width: 5 }));
      drawBar(0, { fill: s.hue ? s.tone.line : 'muted' });
      const { x, y, hw } = this.def.wordsPlace.call(this, s, up);
      // a bar too short for its words says nothing: they would stand on the curve
      const fits = isUpright ? 1 : smooth(clamp((bar.w - 1.5 * hw) / (0.4 * hw || 1)));
      const there = amount(s.label) * clamp(share * 3 - 1.5) * fits;
      if (there <= 0) return;
      const look = { ...WORD_STYLE, align: 'center', halo: 'ground', fill: s.hue ? s.ink : 'ink' };
      pen.group({ alpha: there }, () => pen.text(s.label, x, y, look));
    });
  },
  get: titleGetters,
  verbs: {
    /** The end, or both ends. */
    to(...ends) {
      const options = isOptions(ends.at(-1)) ? ends.pop() : undefined;
      const [from, to] = ends;
      return this.goThere(to === undefined ? { to: from } : { from, to }, options);
    },
  },
});
