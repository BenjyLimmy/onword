// The part `line`: straight through two points, with its slope; the tangent where they meet.
import { clamp, LAST, mix, part } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { withUnit } from '../shared/numbers.js';
import { ownerOf } from '../shared/plot.js';
import { wordsOrNumber, writeKept } from '../shared/readings.js';
import { drawnShare, GHOST_PX, outlined, withGhost } from '../shared/strokes.js';
import { tangent } from './curve-geometry.js';
import { checkedPair } from './ends.js';
import { HOLD_AT_PLACE, plotRect, titleGetters, windowNow } from './piece.js';
import { drawPieceWords } from './piece-words.js';

const FROM_EDGE_PX = 30;

/** How far to go back from a point, against its direction, until it is well inside 0 to size. */
function stepsBack(v, direction, size) {
  if (direction > 0) return (v - size + FROM_EDGE_PX) / direction;
  return direction < 0 ? (v - FROM_EDGE_PX) / direction : 0;
}

function slopeUnit({ xUnit, yUnit }) {
  return xUnit && yUnit ? `${yUnit}/${xUnit}` : yUnit;
}

export const line = part('line', {
  holds: HOLD_AT_PLACE,
  args: ['p', 'q'],
  layer: 3,
  ownLabel: true,
  ownMark: true,
  enter: 'draw',
  leaves: LAST.state,
  sizes: false,
  isLine: true,
  wordSeats: 2,
  ownGhost: true,
  props: { p: 'fixed', q: 'fixed', show: 'text', digits: 'fixed', dashed: ['fixed', false] },
  rect: plotRect,
  placeNow() {
    const { p, q } = this.read();
    const [x0, y0] = p.at();
    const [x1, y1] = q.at();
    return [(x0 + x1) / 2, (y0 + y1) / 2];
  },
  counts() {
    return { slope: this.slope };
  },
  body() {
    const up = windowNow(this);
    const { a, b } = this.endsNow(up);
    const w = up.x1 - up.x0;
    const h = up.y0 - up.y1;
    const [x0, x1] = [a[0], b[0]].map((v) => clamp(v, 0, w));
    const [y0, y1] = [a[1], b[1]].map((v) => clamp(v, 0, h));
    return [x0, Math.min(y0, y1), x1 - x0, Math.abs(y0 - y1)];
  },
  placeAlong(_s, up) {
    const { a, b, there } = this.endsNow(up);
    const [share] = drawnShare(this, { t: clock.t, enter: this.seen.at(clock.t) });
    const climb = (b[1] - a[1]) / (b[0] - a[0]);
    return {
      f: (x) => up.y1 + a[1] + (x - up.x0 - a[0]) * climb,
      lo: up.x0 + a[0],
      hi: there && Number.isFinite(climb) ? up.x0 + mix(a[0], b[0], share) : -Infinity,
    };
  },
  words(s, up) {
    const { a, b, dir } = this.endsNow(up);
    const [x, y] = this.seat ? a : b;
    const [dx, dy] = this.seat ? dir.map((v) => -v) : dir;
    const back = Math.max(50, stepsBack(x, dx, up.x1 - up.x0), stepsBack(y, dy, up.y0 - up.y1));
    return {
      text: wordsOrNumber(this, s, () =>
        withUnit(writeKept(this, 'slope', this.slope), slopeUnit(up)),
      ),
      px: up.x0 + x - dx * back,
      py: up.y1 + y - dy * back,
      angle: Math.atan2(-dir[1], dir[0]),
      gap: 22,
    };
  },
  draw(pen, s, up) {
    const { a, b, there } = this.endsNow(up);
    if (!there) return;
    const [share, alpha] = drawnShare(this, s);
    const x = mix(a[0], b[0], share);
    const y = mix(a[1], b[1], share);
    const drawLine = (stroke, width, dash = s.dashed) =>
      pen.line(a[0], a[1], x, y, { stroke, width, dash });
    pen.group({ alpha }, () => {
      outlined(pen, s.marked, (stroke, width) => drawLine(stroke, width - 2));
      withGhost(pen, s.ghost, (isGhost) =>
        isGhost ? drawLine(s.tone.line, GHOST_PX, true) : drawLine(s.tone.line, 6),
      );
    });
    const wordsThere = share < 1 ? clamp(share * 4 - 3) : 1;
    drawPieceWords(pen, this, s, up, up.x0, up.y1, alpha * wordsThere);
  },
  get: {
    ...titleGetters,
    /** The climb per step to the right; where its two points meet, that of the curve. */
    slope(s) {
      const [x0, y0] = s.p.at();
      const [x1, y1] = s.q.at();
      const [from, to] = ownerOf(this).read().x;
      const dx = x1 - x0;
      if (Math.abs(dx) > (to - from) * 1e-6) return (y1 - y0) / dx;
      const curve = [s.q, s.p].map((point) => point.node?.read().on).find(Boolean);
      if (curve) return tangent(curve.read().fn, (x0 + x1) / 2, (to - from) * 1e-4);
      return Math.abs(y1 - y0) > 1e-9 ? Infinity : NaN;
    },
  },
  verbs: {
    to(p, q) {
      const [from, to] = checkedPair(this.owner, p, q, 'a line');
      if (from) {
        this.change('p', from);
        this.change('q', to);
      }
      return this;
    },
    /**
     * Its two ends in px of the plot: a fixed length
     * beyond the points, so that only the slope turns it.
     */
    endsNow(up) {
      const s = this.read();
      const { slope } = this;
      const beyond = 0.2 * (up.x1 - up.x0);
      const ends = [s.p.at(), s.q.at()]
        .map(([x, y]) => [up.toX(x) - up.x0, up.toY(y) - up.y1])
        .sort((a, b) => a[0] - b[0]);
      const perX = (up.x1 - up.x0) / (up.x[1] - up.x[0]);
      const perY = (up.y0 - up.y1) / (up.y[1] - up.y[0]);
      const length = Math.hypot(perX, slope * perY);
      const isSteep = !Number.isFinite(slope);
      const dir = isSteep ? [0, -1] : [perX / length, (-slope * perY) / length];
      if (isSteep) ends.sort((a, b) => b[1] - a[1]);
      return {
        a: ends[0].map((v, i) => v - dir[i] * beyond),
        b: ends[1].map((v, i) => v + dir[i] * beyond),
        dir,
        there: !Number.isNaN(slope),
      };
    },
  },
});
