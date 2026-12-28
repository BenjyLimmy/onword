// The part way of a system: an arrow from a line, a place or a thing to another one.

import { mix, part, share } from '../../part/index.js';
import { withGhost } from '../shared/strokes.js';
import { wayPoints } from './plan.js';

const WIDTH_PX = 7;

export const way = part('way', {
  enter: 'draw',
  hidden: ['label', 'lit'],
  ownLabel: true,
  empty: () => true,
  props: { lit: ['amount', 0] },
  rect() {
    this.points = wayPoints(this, this.system.plan);
    const [xs, ys] = [0, 1].map((axis) => this.points.map((point) => point[axis]));
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    return { x, y, w: Math.max(1, Math.max(...xs) - x), h: Math.max(1, Math.max(...ys) - y) };
  },
  draw(pen, s) {
    const [left, top] = [0, 1].map((axis) => Math.min(...this.points.map((point) => point[axis])));
    const points = this.points.map(([x, y]) => [x - left, y - top]);
    const never = neverGone(this);
    // the way back runs on the same line, and shows it
    if (never > 0 && isShownBy(this, wayBack(this))) {
      pen.group({ alpha: 1 - never }, () => this.drawLine(pen, s, points, false));
      return;
    }
    withGhost(pen, never, (isGhost) => this.drawLine(pen, s, points, isGhost));
  },
  inner: ['drawLine'],
  verbs: {
    drawLine(pen, s, points, isGhost) {
      pen.arrow(points, {
        stroke: isGhost ? 'faint' : ['muted', 'ink', s.lit],
        width: mix(WIDTH_PX, 10, s.lit),
        dash: isGhost,
        radius: 26,
        upTo: s.enter,
      });
    },
  },
});

/** When both are dead the first of them is drawn. */
const isShownBy = (way, back) =>
  back &&
  (neverGone(back) < neverGone(way) ||
    way.system.ways.indexOf(back) < way.system.ways.indexOf(way));

/** The way that leads back over the same points. */
function wayBack({ system, from, to, points }) {
  const back = points.toReversed().join();
  return system.ways.find(
    (other) =>
      !other.isReplaced &&
      other.from.thing === to.thing &&
      other.to.thing === from.thing &&
      wayPoints(other, system.plan).join() === back,
  );
}

/** 0 to 1: how sure it is that nothing goes this way, for what it comes from, or leads to, is dead. */
function neverGone({ from, to }) {
  const dead = (node) => share(node.now.state, 'no');
  if (from.line) return from.line.level >= Math.round(from.thing.now.ran) ? dead(from.thing) : 0;
  const ends = [from, to].flatMap(({ thing, place }) => [place ? dead(place) : 0, dead(thing)]);
  return Math.max(...ends);
}

export const isWay = (node) => node.def === way.def;
