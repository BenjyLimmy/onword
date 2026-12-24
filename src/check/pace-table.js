// The table of the steps that `check` prints.
import { short } from '../problems.js';
import { findings } from './pace-findings.js';
import { steps } from './steps.js';
import { isTooFast } from './travels.js';
import { inPixels, inSeconds, startOf, travellerOf } from './wording.js';

const GROUPS = 2; // of things on their way in one step: more is not read

/** What goes where in a step, the farthest first; things of one kind together, with the fastest of them. */
function movesOf(film, { ways, picture }) {
  const groups = new Map();
  for (const way of [...ways].sort((a, b) => b.far - a.far)) {
    const { carrier, name } = way.node.def;
    const kind = carrier ? 'message' : name;
    const group = groups.get(kind) ?? { kind, names: new Set(), count: 0, fastest: way };
    group.names.add(travellerOf(film, way));
    group.count += 1;
    if (way.peak > group.fastest.peak) group.fastest = way;
    groups.set(kind, group);
  }
  const texts = [...groups.values()].slice(0, GROUPS).map(({ kind, names, count, fastest }) => {
    const who = count > 2 ? `${count} ${kind}s` : [...names].join(', ');
    const how = `${inPixels(fastest.far)} px in ${inSeconds(fastest.d)}`;
    return `${who} ${how}${isTooFast(fastest) ? ' FAST' : ''}`;
  });
  return texts.join('; ') || (picture ? 'new picture' : '');
}

/** A row for each step, as text. short: whether the pace findings are about it. */
export function table(film) {
  const wrong = new Set(findings(film).flatMap((finding) => finding.at));
  return steps(film).map((step) => ({
    line: step.line,
    t: step.t,
    start: startOf(step),
    picture: step.picture,
    moves: movesOf(film, step),
    leads: short(step.leads, 60),
    stands: step.stands,
    short: wrong.has(step.t),
    atOnce: step.atOnce,
    names: step.names,
  }));
}
