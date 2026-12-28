// The ways of a board: an arrow from one thing, row or line to another.

import { clamp, mix, part, share } from '../../part/index.js';
import { quote } from '../../problems.js';
import { drawCross } from '../shared/content.js';
import { withGhost } from '../shared/strokes.js';
import { tint } from '../shared/tint.js';
import { blend, lengthOf, pointAt } from '../shared/way-geometry.js';

const WIDTH_PX = 7;
const CROSS_PX = 56;
const NOWHERE = [
  [0, 0],
  [1, 0],
];

export const way = part('way', {
  enter: 'draw',
  ownLabel: true,
  ownSign: 'no',
  ownGhost: true,
  sizes: false,
  hidden: ['label', 'route', 'short'],
  empty: () => true,
  /** short: so many px before its target it ends. */
  props: { route: ['number', 0], short: ['number', 0] },
  get: {
    title() {
      return quote(this.key);
    },
  },
  rect(_pen, s) {
    const i = Math.floor(s.route);
    const [from, to] = [i, Math.min(i + 1, this.routes.length - 1)].map(
      (n) => this.board.routeOf(this, n) ?? NOWHERE,
    );
    this.points = shorter(blend(from, to, s.route - i), s.short);
    const [xs, ys] = [0, 1].map((axis) => this.points.map((point) => point[axis]));
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    return { x, y, w: Math.max(1, Math.max(...xs) - x), h: Math.max(1, Math.max(...ys) - y) };
  },
  draw(pen, s) {
    const [left, top] = [0, 1].map((axis) => Math.min(...this.points.map((point) => point[axis])));
    const points = this.points.map(([x, y]) => [x - left, y - top]);
    const no = share(s.state, 'no');
    const own = tint(s.as, (hue) => hue ?? 'muted');
    const quiet = (isGhost) => (isGhost && !s.as ? 'faint' : own);
    withGhost(pen, Math.max(no, share(s.state, 'ghost'), neverGone(this)), (isGhost) =>
      pen.arrow(points, {
        stroke: no > 0 ? [own, 'red', no] : quiet(isGhost),
        width: mix(WIDTH_PX, WIDTH_PX + 2, clamp(tint(s.as, (hue) => (hue ? 1 : 0)))),
        dash: isGhost,
        radius: 22,
        upTo: s.enter,
      }),
    );
    const [x, y] = pointAt(points, lengthOf(points) / 2);
    drawCross(pen, x, y, CROSS_PX, no);
  },
});

/** The same way, that ends so many px before its end. Something of it stays. */
function shorter(points, short) {
  if (!(short > 0)) return points;
  const long = lengthOf(points);
  const until = Math.max(long * 0.2, long - short);
  const kept = [points[0]];
  for (let i = 1; i < points.length; i++) {
    if (lengthOf(points.slice(0, i + 1)) >= until) break;
    kept.push(points[i]);
  }
  return [...kept, pointAt(points, until).slice(0, 2)];
}

/** 0 to 1: how sure it is that nothing goes this way, for what it comes from, or leads to, is over or not there yet. */
function neverGone(node) {
  const { board, key, routes } = node;
  const scene = board.plan.scenes[routes[Math.round(node.now.route)]];
  const { from, to } = scene?.ways.get(key) ?? {};
  if (!from) return 0;
  const over = ({ key: name }) => {
    const { state, closed = 0 } = board.thingNow(name)?.now ?? {};
    return Math.max(closed, share(state, 'no'), share(state, 'ghost'));
  };
  const program = from.line === undefined ? null : board.thingNow(from.key);
  if (program) {
    const level = scene.scene[from.key].runs.indexOf(from.line);
    if (level < Math.round(program.now.ran)) return over(to);
  }
  return Math.max(over(from), over(to));
}
