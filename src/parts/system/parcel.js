// The part parcel: what is sent in a system. Where words stand it goes behind the thing, not over them.

import { linear, mix, part } from '../../part/index.js';
import { lengthOf, pointAt } from '../shared/way-geometry.js';
import { contentWidth, drawContent, hueOf } from './content.js';
import { CONTENT_PX } from './measures.js';
import { wayPoints } from './plan.js';

/** Seconds that a leg takes at least, and to pass a thing between two of them. */
const LEG_S = 0.9;
const PASS_S = 0.4;
/** As far as nothing stands out of a window. */
const FAR_PX = 4000;

export const parcel = part('parcel', {
  args: ['text'],
  main: 'text',
  framed: true,
  carrier: true,
  ownGhost: true,
  ownLabel: true,
  enters: 0,
  leaves: () => 0,
  hidden: ['go', 'label'],
  props: { text: 'text', go: ['number', 0] },
  empty() {
    return this.isBehind;
  },
  rect(pen, s) {
    const { plan } = this.system;
    const w = contentWidth(pen, s.text) * plan.growth;
    const h = Math.min(CONTENT_PX.h * plan.growth, plan.step - 14);
    const [x, y] = this.stand(plan, s.go, w);
    return { x: x - w / 2, y: y - h / 2, w, h };
  },
  draw(pen, s) {
    if (this.isBehind) return;
    const [from, to] = this.window;
    const look = { text: s.text, hue: s.hue ?? hueOf(s.text), ghost: s.ghost, high: s.h };
    pen.clip(from + s.w / 2, -FAR_PX, to - from, 2 * FAR_PX, () =>
      drawContent(pen, { x: s.w / 2, y: s.h / 2, growth: this.system.plan.growth, ...look }),
    );
  },
  inner: ['stand'],
  verbs: {
    /** Where its middle is. On leg i `go` is from 2i to 2i + 1; from there to the next leg it is behind the thing between them. */
    stand(plan, go, w) {
      const legs = this.ways.map((way, i) => legOf(this, plan, way, i, w));
      const i = Math.min(Math.floor(go / 2), legs.length - 1);
      const p = go - 2 * i;
      const leg = legs[i];
      this.isBehind = p > 1 && i < legs.length - 1;
      if (this.isBehind) {
        const next = legs[i + 1].points[0];
        return leg.points.at(-1).map((v, axis) => mix(v, next[axis], p - 1));
      }
      const at = pointAt(leg.points, Math.min(p, 1) * lengthOf(leg.points));
      this.window = leg.window.map((x) => x - at[0]);
      return at;
    },
  },
});

/** One leg: its points, from the middle of a place where nothing stands in between, else from behind the edge; and the part of the picture in which it is seen. */
function legOf({ ways, source, goal }, plan, way, i, w) {
  const points = wayPoints(way, plan);
  const toRight = points.at(-1)[0] > points[0][0];
  const first = i === 0 ? openSeat(source, plan, points[0], toRight) : null;
  const last = i === ways.length - 1 ? openSeat(goal, plan, points.at(-1), !toRight) : null;
  const inside = (toRight ? 1 : -1) * (w / 2 + 4);
  const behind = ([x, y], by) => [x + by, y];
  const edges = [first ? null : points[0][0], last ? null : points.at(-1)[0]];
  const [left, right] = toRight ? edges : edges.toReversed();
  return {
    points: [first ?? behind(points[0], -inside), ...points, last ?? behind(points.at(-1), inside)],
    window: [left ?? -FAR_PX, right ?? FAR_PX],
  };
}

/** The middle of what a place holds, when the way to it goes straight on and no words stand before it. */
function openSeat(place, { boxes }, [, y], isAtRight) {
  if (!place || place.tracks.atHead.first) return null;
  if (place.tracks.name.first && !isAtRight) return null;
  const box = boxes.get(place);
  const middle = box.y + box.h / 2;
  return Math.abs(middle - y) < 4 ? [box.x + box.seat.x, middle] : null;
}

const secondsOf = (legs) => legs * LEG_S + (legs - 1) * PASS_S;
export const rideSeconds = ({ ways }) => secondsOf(ways.length);

/** It gathers pace on its first leg, slows down on its last one, and keeps its pace in between. */
export function ride(node, start, d) {
  const legs = node.ways.length;
  const pace = d / secondsOf(legs);
  let t = start;
  for (let i = 0; i < legs; i++) {
    const [begins, ends] = [i === 0, i === legs - 1];
    const ease = begins && ends ? undefined : (begins && gathers) || (ends && slows) || linear;
    node.change('go', 2 * i + 1, { t, d: LEG_S * pace, ease });
    t += LEG_S * pace;
    if (ends) return;
    node.change('go', 2 * i + 2, { t, d: PASS_S * pace, ease: linear });
    t += PASS_S * pace;
  }
}
const gathers = (p) => (p * p * (3 - p)) / 2;
const slows = (p) => 1 - gathers(1 - p);
