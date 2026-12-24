// The part `dot`: a point on a curve, or at a height of its own.
import { amount, clamp, dot as disc, LAST, mix, Node, part } from '../../part/index.js';
import { withUnit } from '../shared/numbers.js';
import { ownerOf } from '../shared/plot.js';
import { wordsOrNumber, writeKept } from '../shared/readings.js';
import { checkInside, isPlainOptions } from './arguments.js';
import { screenAngle, tangent } from './curve-geometry.js';
import { drawPieceWords } from './piece-words.js';
import { EDGE_FADE_PX } from './ticks.js';

const SIZE = 28;
const HALF = SIZE / 2;

export const dot = part('dot', {
  args: (x, y, options) =>
    isPlainOptions(y) || y === undefined ? { x, ...y } : { x, y, ...options },
  main: 'x',
  holds: true,
  layer: 6,
  wordSeats: 2,
  sizes: false,
  ownLabel: true,
  free: true,
  ring: [11, 11],
  enters: LAST.state,
  leaves: LAST.state,
  props: {
    x: 'number',
    y: 'number',
    on: 'fixed',
    show: 'text',
    drop: ['amount', 0],
    hollow: ['fixed', false],
    digits: 'fixed',
  },
  size: () => ({ w: SIZE, h: SIZE }),
  arrange: () => [],
  reads() {
    return amount(this.now.label) || this.now.show ? 2 : 0;
  },
  placeNow() {
    const s = this.read();
    return [s.x, s.y ?? s.on.read().fn(s.x)];
  },
  rect(_pen, _s, up) {
    const [x, y] = this.def.placeNow.call(this);
    return { x: up.toX(x) - HALF, y: up.toY(y) - HALF, w: SIZE, h: SIZE };
  },
  /** What a measured height that comes from elsewhere stands at: from the x axis up to the dot. */
  stroke(_pen, _s, up) {
    const [, y] = this.def.placeNow.call(this);
    return { ends: [HALF, up.y0 - up.toY(y) + HALF, HALF, HALF] };
  },
  counts() {
    const [x, y] = this.def.placeNow.call(this);
    return { x, y };
  },
  words(s, up) {
    const [x, y] = this.def.placeNow.call(this);
    const isFree = this.tracks.y.target() !== undefined && !s.on;
    const tell = (what) => {
      const across = withUnit(writeKept(this, 'x', x), up.xUnit);
      const high = withUnit(writeKept(this, 'y', y), up.yUnit);
      if (what === 'x') return across;
      return what === 'y' ? high : `${across}, ${high}`;
    };
    return {
      text: wordsOrNumber(this, s, tell),
      px: up.toX(x),
      py: up.toY(y),
      angle: isFree ? 0 : screenAngle(s.on.read().fn, x, up),
      gap: isFree ? 34 : 28,
      level: this.seat,
    };
  },
  draw(pen, s, up) {
    const [x, y] = this.def.placeNow.call(this);
    const px = up.toX(x);
    const py = up.toY(y);
    const left = px - HALF;
    const top = py - HALF;
    const outside = Math.max(up.x0 - px, px - up.x1, up.y1 - py, py - up.y0, 0);
    pen.group({ alpha: 1 - clamp(outside / EDGE_FADE_PX) }, () => {
      if (s.drop > 0) {
        const line = { stroke: 'muted', width: 'thin', dash: true, cap: 'flat' };
        pen.line(HALF, HALF, HALF, mix(HALF, up.y0 - top, s.drop), line);
        pen.line(HALF, HALF, mix(HALF, up.x0 - left, s.drop), HALF, line);
      }
      disc(pen, HALF, HALF, { colour: s.tone.line, hollow: s.hollow });
      drawPieceWords(pen, this, s, up, left, top);
    });
  },
  get: {
    x(s) {
      return s.x;
    },
    y() {
      return this.def.placeNow.call(this)[1];
    },
    slope(s, up) {
      if (!s.on) return NaN;
      return tangent(s.on.read().fn, s.x, (up ?? ownerOf(this).read()).x[1] * 1e-4 || 1e-4);
    },
  },
  verbs: {
    set(props) {
      // from the curve it has been on until now
      if ('y' in props && this.now.y === undefined) this.change('y', this.y, { d: 0 });
      return Node.prototype.set.call(this, props);
    },
    to(x, options) {
      checkInside(ownerOf(this), x, undefined, this.def.name);
      return this.goThere({ x }, options);
    },
  },
});
