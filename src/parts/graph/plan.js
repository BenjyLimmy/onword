// What a graph needs in one picture: its states, the room of every node, and three arrangements of it.

import { problem, rig } from '../../part/index.js';
import { quote } from '../../problems.js';
import { setClock } from '../../time/index.js';
import { extentOf } from './extent.js';
import { layered } from './layered.js';
import { rowNamed } from './lookup.js';
import { ringPlaces } from './ring.js';
import { isRowName, ROW_NAME_STYLE } from './row-name.js';
import { statesBetween } from './states.js';

/** Px between two layers (`m`) and between two nodes in one (`c`), and how much larger than it must be a ring is: in the closest, the usual and the widest arrangement. */
const GAPS = {
  right: { m: [80, 150, 240], c: [28, 56, 120] },
  down: { m: [70, 112, 180], c: [26, 40, 100] },
};
const RING_SCALES = [0.86, 1, 1.35];

/** The plan of the picture at t, made when it is first asked for. */
export function planPicture(g, pen, t) {
  const { film } = rig;
  const i = Math.max(
    0,
    film.pictures.findLastIndex((p) => p.t <= t + 1e-6),
  );
  if (g.plan?.film === film && g.plan.i === i) return g.plan;
  const from = film.pictures[i]?.t ?? 0;
  const to = film.pictures[i + 1]?.t ?? Infinity;
  const { direction, align } = g.now;
  const { states, nodes, edges } = statesBetween(g, pen, from, to);
  const down = direction === 'down';
  const round = direction === 'round';
  const names = [...g.ever].filter(isRowName);
  reportUnknownRows(g, names);
  const plan = { film, i, down, round, states, column: columnWidth(names, pen, down) };
  const gaps = GAPS[down ? 'down' : 'right'];
  plan.levels = [0, 1, 2].map((k) => {
    const options = {
      gapM: gaps.m[k],
      gapC: gaps.c[k],
      keepOrder: g.isTree,
      lanes: align === 'start',
    };
    const level = round
      ? ringPlaces(nodes, states, RING_SCALES[k])
      : layered(nodes, edges, states, options);
    return { ...level, ...extentOf(level, states, plan), group: extentsByOpened(level, plan) };
  });
  plan.size = plan.levels.map((level) => {
    const [m, c] = [level.to[0] - level.from[0], level.to[1] - level.from[1]];
    return down ? [c, m] : [m, c];
  });
  setClock(t, true);
  g.plan = plan;
  return plan;
}

/** With a node opened a graph is arranged by itself: its extent for each set of opened nodes. */
function extentsByOpened(level, plan) {
  const { states } = plan;
  const sets = new Set(states.map((state) => state.opened));
  return new Map(
    [...sets].map((opened) => [
      opened,
      extentOf(level, states, plan, (state) => state.opened === opened),
    ]),
  );
}

/** The room for the names of the rows, before all nodes. */
function columnWidth(names, pen, down) {
  if (!names.length) return 0;
  if (down) return 72;
  return Math.max(...names.map((name) => pen.measure(name.text, ROW_NAME_STYLE))) + 48;
}

function reportUnknownRows(g, names) {
  for (const name of names)
    for (const { key } of name.hooks) {
      if (rowNamed(g, key) || name.told) continue;
      name.told = true;
      problem(
        `rows: ${quote(name.text)} stands before the row of ${quote(key)}, which never comes into the graph`,
        `it has ${[...g.keyed.keys()].join(', ')}`,
        g.site,
      );
    }
}
