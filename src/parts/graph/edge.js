// The part edge: a line of a graph.

import { clamp, mix, part, problem, rig, smooth } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { drawWay, drawWords } from '../shared/way-drawing.js';
import { around, blend, CLEAR, grown, lengthOf, wayBetween } from '../shared/way-geometry.js';
import { edgeWay } from './edge-path.js';
import { nodeOf } from './lookup.js';

/** Seconds in which a graph rearranges. */
export const ARRANGE_S = 0.8;
const NOWHERE = { x: 0, y: 0, w: 0, h: 0 };

export const edge = part('edge', {
  ownLabel: true,
  ownMark: true,
  enter: 'draw',
  enters: 0.6,
  leaves: 0.4,
  hidden: ['broken', 'walked'],
  ownGhost: true,
  props: { dashed: ['fixed', false], broken: ['amount', 0], walked: ['amount', 0] },
  rect(_pen, _s, up) {
    this.placed = this.ways?.length
      ? grown(around(wayNow(this, up).map(([x, y]) => ({ x, y, w: 0, h: 0 }))), 6)
      : NOWHERE;
    return this.placed;
  },
  draw(pen, s, up) {
    if (!this.ways?.length || !up) return;
    const { x, y } = this.placed;
    const points = wayNow(this, up);
    const way = points.map(([u, v]) => [u - x, v - y]);
    const { arrows } = this.graph.now;
    const isBack = arrows === 'back';
    const isPlain = arrows === false;
    const there = Math.min(1, ...this.ends.map((end) => up.of(end).a));
    pen.group({ alpha: there }, () => {
      drawWay(pen, s, isBack ? reversedWay(way, points[0], up.outline(this.ends[0])) : way, {
        upTo: s.enter,
        broken: s.broken,
        bent: way.length > 2,
        plain: isPlain,
      });
      if (s.walked > 0)
        pen.arrow(way, {
          stroke: s.hue ? s.tone.line : 'ink',
          width: 8,
          upTo: s.walked,
          ...((isBack || isPlain) && { head: 'none' }),
        });
      if (s.label)
        pen.group({ alpha: clamp(s.enter * 2 - 1) }, () =>
          drawWords(pen, s, way, this.spotNow, this.carries),
        );
    });
  },
  verbs: {
    send(x, options) {
      return this.graph.send(x, this.ends, options);
    },
    reply(x, options) {
      return this.graph.send(x, [...this.ends].reverse(), options);
    },
    cut() {
      return this.setOwn({ broken: 1 });
    },
    mend() {
      return this.setOwn({ broken: 0 });
    },
    /** Starts at another piece of the same node. */
    from(piece) {
      const { film } = rig;
      const t = film ? Math.max(film.t, this.readyAt) : 0;
      const [a] = this.ends;
      if (piece?.isNothing) return this;
      if (nodeOf(this.graph, piece) !== a) {
        problem(
          `${piece?.title ?? piece} is not a piece of ${a.title}`,
          'to hang it on another node use .move()',
        );
        return this;
      }
      this.hooks.push({ t, ends: this.ends, piece });
      this.graph.touched.push(t);
      film?.note(this, t, film.still ? 0 : ARRANGE_S, 'arrange');
      return this;
    },
  },
});

export const isEdge = (kid) => kid.def === edge.def;

/** Its points at this frame, in the px of the graph: one shape bends into the next while the graph rearranges. */
export function wayNow(node, up) {
  if (node.wayAt === clock.id) return node.way;
  const { ways } = node;
  const { t } = clock;
  const last = Math.max(
    0,
    ways.findLastIndex((shape) => shape.t <= t),
  );
  let i = last;
  while (i > 0 && t < ways[i].t + ways[i].d) i--;
  let way = edgeWay(ways[i].to, up);
  let { f, side } = ways[i].to.spot;
  for (i++; i <= last; i++) {
    const { t: start, d, to } = ways[i];
    const p = smooth((t - start) / d);
    way = blend(way, edgeWay(to, up), p);
    if (to.a !== ways[i - 1].to.a) way = lettingGo(way, p);
    f = mix(f, to.spot.f, p);
    side = mix(side, to.spot.side, p);
  }
  node.wayAt = clock.id;
  node.spotNow = { f, side };
  node.way = way;
  return way;
}

/** A line that is hung on another node lets go of the old one before it takes hold of the new. */
function lettingGo(way, p) {
  const all = lengthOf(way);
  return wayBetween(way, all * 0.55 * Math.sin(Math.PI * p), all);
}

/** From the second node to the first: its tip stops as far from the first as a tip does. */
function reversedWay(way, [x, y], r) {
  const near = Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.h));
  const all = lengthOf(way);
  return wayBetween(way, clamp(CLEAR - near, 0, all / 3), all).reverse();
}
