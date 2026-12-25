// The table of the steps that `check` prints.
import { bare, short } from '../problems.js';
import { findings } from './pace-findings.js';
import { steps } from './steps.js';
import { isTooFast, rush, singly } from './travels.js';
import { inPixels, inSeconds, startOf, travellerOf } from './wording.js';

const GROUPS = 2; // of things on their way in one step: more is not read

/** What goes where in a step, the farthest first; things of one kind together, with the fastest of them. */
function movesOf(film, { ways, picture }) {
  const groups = new Map();
  for (const way of [...ways].sort((a, b) => b.far - a.far)) {
    const { carrier, name } = way.node.def;
    const kind = carrier ? 'message' : name;
    const single = singly(way).reduce((a, b) => (rush(b) > rush(a) ? b : a));
    const group = groups.get(kind) ?? { kind, names: new Set(), count: 0, fastest: single };
    group.names.add(travellerOf(film, way));
    group.count += 1;
    if (rush(single) > rush(group.fastest)) group.fastest = single;
    groups.set(kind, group);
  }
  const texts = [...groups.values()].slice(0, GROUPS).map(({ kind, names, count, fastest }) => {
    const who = count > 2 ? `${count} ${kind}s` : [...names].join(', ');
    const how = `${inPixels(fastest.far)} px in ${inSeconds(fastest.d)}`;
    return `${who} ${how}${isTooFast(fastest) ? ' FAST' : ''}`;
  });
  return texts.join('; ') || (picture ? 'new picture' : '');
}

/** Whether a rate stood on a link before this one began. */
const goesOnFrom = (film, flow) =>
  film.flows.some((other) => other.node === flow.node && other.until === flow.t && other.rate > 0);

/** What a flow on a link begins, changes or ends. Nobody waits for it, so it is no step and nothing stands. */
function flowRow(film, flow) {
  const { t, rate, cue, node, until } = flow;
  const [from, to] = [node.ends[0], node.ends.at(-1)].map((end) => bare(end, film, t));
  const isEnd = !rate;
  const verb = goesOnFrom(film, flow) ? 'goes on' : 'begins';
  return {
    line: cue?.source ?? 0,
    t,
    start: startOf({ word: cue?.word ?? null }),
    picture: false,
    moves: isEnd
      ? ''
      : `${rate} a second${until < film.duration ? ` until ${until.toFixed(1)} s` : ''}`,
    leads: short(`the flow from ${from} to ${to} ${isEnd ? 'ends' : verb}`, 60),
    stands: null,
    short: false,
    atOnce: 0,
    names: [],
  };
}

/** A row for each step, and for each change of a flow, as text. short: whether the pace findings are about it. */
export function table(film) {
  const flows = film.flows.filter(({ node, t }) => node?.ends && t > 0);
  return [...stepRows(film), ...flows.map((flow) => flowRow(film, flow))].sort((a, b) => a.t - b.t);
}

function stepRows(film) {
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
