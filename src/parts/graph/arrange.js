// The boxes of the nodes at a frame.

import { natural } from '../../layout/index.js';
import { setClock } from '../../time/index.js';
import { boxesInState, outlinesOf, placeMixer } from './boxes.js';
import { routeEdges } from './edge-ways.js';
import { planPicture } from './plan.js';

/** The box of every kid, null for the lines, which are given their ways. */
export function placeNodes(g, pen, s) {
  const plan = planPicture(g, pen, s.t);
  const k = Math.max(
    0,
    plan.states.findLastIndex((state) => state.t <= s.t + 1e-6),
  );
  const state = plan.states[k];
  const mixed = placeMixer(plan, s, state);
  const boxes = boxesInState(g, plan, k, mixed);
  const outlines = outlinesOf(state, boxes);
  g.edge = mixed(0, (level) => level.group.get(state.opened).from[0]); // where the names of the rows stand
  routeEdges({ g, plan, k, state, mixed, boxes, outlines }, pen, s);
  setClock(s.t, true); // measuring moved it
  return s.kids.map(({ node }) => {
    if (node.def.layout) natural(node, s.t);
    return outlines.get(node) ?? null;
  });
}
