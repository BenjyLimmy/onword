// Where something goes on a board: from name to name, along the arrows that lead there.

import { problem } from '../../part/index.js';
import { quote } from '../../problems.js';
import { kindOf, mean, waysIn } from './scenes.js';

/** What is meant by a name on the way: a point [x, y], or { key, row, line }; of a card the thing that holds it. */
export function stopOf(board, scene, before, name) {
  if (Array.isArray(name)) return name;
  const values = [scene, before].find((one) => mean(one, name));
  if (!values) {
    problem(
      `${board.title} has no ${quote(name)} on the way`,
      'write the names of things that are there, or a point: [960, 540]',
    );
    return null;
  }
  const found = mean(values, name);
  const { in: home } = values[found.key];
  if (kindOf(found.key, values[found.key]) !== 'card' || home === undefined) return found;
  return { ...mean(values, home), card: found.key };
}

/** From stop to stop, over the things that arrows lead through: [{ from, to, way }]; way: null where no arrow leads. */
export function legsOf(before, scene, stops) {
  const ways = [...waysIn(scene), ...waysIn(before)];
  return stops.slice(1).flatMap((to, i) => {
    const from = stops[i];
    if (Array.isArray(from) || Array.isArray(to)) return [{ from, to, way: null }];
    return along(ways, from, to) ?? [{ from, to, way: null }];
  });
}

/** The fewest arrows from one thing to another; against an arrow only where no other way is as short. */
function along(ways, from, to) {
  const open = [{ at: from, legs: [] }];
  const seen = new Set([from.key]);
  for (const { at, legs } of open) {
    const fits = (end) =>
      end.key === at.key && (legs.length || !at.row || !end.row || end.row === at.row);
    const next = [
      ...ways.filter((way) => fits(way.from)).map((way) => [way.to, way.key]),
      ...ways.filter((way) => fits(way.to)).map((way) => [way.from, way.key]),
    ];
    for (const [end, way] of next) {
      if (seen.has(end.key)) continue;
      const all = [...legs, { from: at, to: end, way }];
      if (end.key === to.key && (!to.row || !end.row || end.row === to.row)) return all;
      seen.add(end.key);
      open.push({ at: end, legs: all });
    }
  }
  return null;
}
