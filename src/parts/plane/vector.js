// The part `vector`: an arrow on a plane.
import { amount, clamp, LAST, part, problem } from '../../part/index.js';
import { readerOf } from '../shared/numbers.js';
import { numeric, ownerOf } from '../shared/plot.js';
import { wordsOrNumber, writeKept } from '../shared/readings.js';
import { drawnShare, GHOST_PX, outlined, WORD_STYLE, withGhost } from '../shared/strokes.js';
import { transform } from './matrix.js';

const SIZE = 24;
const HALF = SIZE / 2;
const HEAD_PX = 4;
const EDGE_FADE_PX = 24;

export const vector = part('vector', {
  args: ['x', 'y'],
  holds: true,
  layer: 2,
  ownLabel: true,
  ownMark: true,
  free: true,
  enter: 'draw',
  leaves: LAST.state,
  ownGhost: true,
  props: { x: 'number', y: 'number', from: 'fixed', show: 'text', digits: 'fixed' },
  size: () => ({ w: SIZE, h: SIZE }),
  arrange: () => [],
  counts() {
    return { x: this.x, y: this.y };
  },
  /** The box of its tip, so that a link, a mark or a held thing finds it. */
  rect(_pen, _s, up) {
    const [x, y] = up.at(...this.tip());
    return { x: x - HALF, y: y - HALF, w: SIZE, h: SIZE };
  },
  /** The pen stands at the box of the tip. */
  draw(pen, s, up) {
    const [share, alpha] = drawnShare(this, s);
    const [tipX, tipY] = up.at(...this.tip());
    const [tailX, tailY] = up.at(...this.tail());
    const x = tailX - tipX + HALF;
    const y = tailY - tipY + HALF;
    const dx = (HALF - x) * share;
    const dy = (HALF - y) * share;
    // an arrow too short for its head is a dot
    const arrowThere = clamp((Math.hypot(dx, dy) - HEAD_PX) / 24);
    const arrow = [
      [x, y],
      [x + dx, y + dy],
    ];
    pen.clip(HALF - tipX, HALF - tipY, up.w, up.h, () =>
      pen.group({ alpha: alpha * arrowThere }, () => {
        outlined(pen, s.marked, (stroke, width) =>
          pen.line(x, y, x + dx, y + dy, { stroke, width: width + 6 }),
        );
        withGhost(pen, s.ghost, (isGhost) =>
          pen.arrow(arrow, {
            stroke: s.tone.line,
            width: isGhost ? GHOST_PX : 'bold',
            dash: isGhost,
          }),
        );
      }),
    );
    const arrived = clamp(share * 4 - 3);
    pen.group({ alpha: alpha * (1 - arrowThere) * arrived }, () =>
      pen.circle(HALF, HALF, 9, { fill: s.tone.line }),
    );
    const text = this.textNow(s);
    const outside = Math.max(-tipX, tipX - up.w, -tipY, tipY - up.h, 0);
    const there = amount(text) * alpha * arrived * (1 - clamp(outside / EDGE_FADE_PX));
    if (there <= 0) return;
    const { cx, cy, style } = this.wordsPlace(pen, s, up, text, dx, dy);
    const look = { ...style, align: 'center', halo: 'ground', fill: s.ink };
    pen.group({ alpha: there }, () => pen.text(text, cx - tipX + HALF, cy - tipY + HALF, look));
  },
  get: {
    /** Where its tip is now, on the grid that does not move. */
    x() {
      return transform(ownerOf(this).entries, this.components())[0];
    },
    y() {
      return transform(ownerOf(this).entries, this.components())[1];
    },
  },
  verbs: {
    to(x, y) {
      if (!numeric(x) || !numeric(y)) {
        problem('a vector needs two numbers', 'write v.to(2, 1)');
        return this;
      }
      this.change('x', x);
      this.change('y', y);
      return this;
    },
    textNow(s) {
      const pair = () => `(${writeKept(this, 'x', this.x)}, ${writeKept(this, 'y', this.y)})`;
      return wordsOrNumber(this, s, pair);
    },
    /**
     * Where its words stand: beyond the tip or at one of its
     * sides. They turn with the arrow and never lie on it.
     */
    wordsPlace(pen, s, up, text, dx, dy) {
      const style = amount(s.label) ? { size: 'm', font: 'math.bold' } : WORD_STYLE;
      const hw = pen.measure(text, style) / 2;
      const [tipX, tipY] = up.at(...this.tip());
      const length = Math.hypot(dx, dy - 4);
      const [alongX, alongY] = length ? [dx / length, (dy - 4) / length] : [0, -1];
      const side = [0, 1, -1][this.seat ?? 0];
      const [awayX, awayY] = side ? [-alongY * side, alongX * side] : [alongX, alongY];
      const off = (side ? 16 : 20) + Math.abs(awayX) * hw + Math.abs(awayY) * 20;
      const back = side ? 14 : 0;
      return {
        style,
        hw,
        cx: clamp(tipX + awayX * off - alongX * back, hw + 8, up.w - hw - 8),
        cy: clamp(tipY + awayY * off - alongY * back, 26, up.h - 26),
      };
    },
    components() {
      const s = this.read();
      return [s.x, s.y];
    },
    tail() {
      const { from } = this.read();
      if (!from) return [0, 0];
      return Array.isArray(from) ? from.map((v) => readerOf(v)()) : from.tip();
    },
    tip() {
      const [x, y] = this.tail();
      const [dx, dy] = this.components();
      return [x + dx, y + dy];
    },
  },
});
