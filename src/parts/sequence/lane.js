// The part lifeline: the line under a head.

import { clamp, part, rig, smooth } from '../../part/index.js';

const LINE_PX = 4;

const lifeline = part('lifeline', {
  enter: 'draw',
  under: true,
  props: {},
  rect(_pen, _s, up) {
    const i = up.lanes.indexOf(this.of);
    const head = up.heads[i];
    const y = Math.min(head.y + head.h, up.h);
    return { x: up.xs[i] - LINE_PX / 2, y, w: LINE_PX, h: Math.max(0, up.end - y) };
  },
  draw(pen, s) {
    if (s.h <= 1) return;
    const x = LINE_PX / 2;
    const upTo = smooth(clamp(s.enter));
    pen.line(x, 0, x, s.h, { stroke: 'rim', width: LINE_PX, cap: 'flat', upTo });
  },
});

/** The line under this head. It belongs to the machine, so the next sequence over the same machines keeps it. */
export function laneUnder(actor) {
  if (!actor.lane || actor.lane.film !== rig.film) {
    actor.lane = lifeline();
    actor.lane.of = actor;
    actor.lane.film = rig.film;
  }
  return actor.lane;
}
