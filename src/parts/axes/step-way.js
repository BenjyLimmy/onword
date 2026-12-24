// One of the two ways of a step, as a piece: step.at('up') is the height that it measures.
import { part, rig } from '../../part/index.js';
import { windowNow } from './piece.js';

const THICK_PX = 7;

export const stepWay = part('way of a step', {
  drawnByWhole: true,
  ownLabel: true,
  sizes: false,
  enters: 0,
  leaves: 0,
  args: ['way'],
  pointsOnly:
    'it is a place to point at, and what comes from it: add(low.dot(t), { from: step.at("up"), copy: true })',
  props: { way: ['fixed', 'up'] },
  rect() {
    const [x0, y0, x1, y1] = endsOf(this);
    return {
      x: Math.min(x0, x1) - THICK_PX / 2,
      y: Math.min(y0, y1) - THICK_PX / 2,
      w: Math.abs(x1 - x0) + THICK_PX,
      h: Math.abs(y1 - y0) + THICK_PX,
    };
  },
  /** Its two ends in px of its own place, the one it is measured from first. */
  stroke() {
    const [x0, y0, x1, y1] = endsOf(this);
    const at = this.def.rect.call(this);
    const { hue, tone } = this.home.parent.read();
    return {
      ends: [x0 - at.x, y0 - at.y, x1 - at.x, y1 - at.y],
      style: { stroke: hue ? tone.line : 'ink', width: THICK_PX, cap: 'round' },
    };
  },
  get: {
    title() {
      return `the way ${this.tracks.way.first} of ${this.home?.parent?.title ?? 'a step'}`;
    },
  },
});

function endsOf(node) {
  const step = node.home.parent;
  const [x0, y0, x1, y1] = step.corners(windowNow(step));
  return node.tracks.way.first === 'up' ? [x1, y0, x1, y1] : [x0, y0, x1, y0];
}

/** For the definition of a step: `find` and `keys` of its two ways. */
export const WAYS = ['across', 'up'];

export function findWay(step, name) {
  if (!WAYS.includes(name)) return undefined;
  step.ways ??= {};
  const known = step.ways[name];
  if (known?.film === rig.film) return known.piece;
  const piece = stepWay(name);
  step.kid(piece);
  step.ways[name] = { film: rig.film, piece };
  return piece;
}
