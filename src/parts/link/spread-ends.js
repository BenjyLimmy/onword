// Lines from different things that end at one side of a part.

import { clamp } from '../../part/index.js';
import { crossings, priceWay } from './cost.js';
import { isFlatSide } from './ends.js';

/** Between two ends at one side. */
const LEAST_STEP_PX = 56;

/** Each line gets its own place at a side that several share: in the order in which they come, or another one where two of them would cross. */
export function spreadEnds(lines, frame) {
  const shared = endsBySide(lines).filter((ends) => !areOfOnePair(ends));
  for (const ends of shared) placeEnds(ends);
  for (const line of lines) priceWay(line, frame);
  for (const ends of shared) uncrossEnds(ends, frame);
}

/** Those between the same two things have their lanes. */
const areOfOnePair = (ends) =>
  ends.length < 2 || ends.every((end) => end.other.node === ends[0].other.node);

/** The ends of the lines, those at one side of a thing together. `at`: where the other end is along that side, `far`: how far off. */
function endsBySide(lines) {
  const sides = new Map();
  const note = (line, name, one, other, side) => {
    const flat = isFlatSide(side);
    const x = other.r.x + other.r.w / 2;
    const y = other.r.y + other.r.h / 2;
    const far = Math.abs(flat ? x - one.r.x - one.r.w / 2 : y - one.r.y - one.r.h / 2);
    const key = `${one.node.id} ${side}`;
    if (!sides.has(key)) sides.set(key, []);
    sides.get(key).push({ line, name, one, other, flat, at: flat ? y : x, far });
  };
  for (const line of lines) {
    line.sa = undefined;
    line.sb = undefined;
    if (line.way.kind === 'direct') continue;
    note(line, 'sa', line.a, line.b, line.way.from);
    note(line, 'sb', line.b, line.a, line.way.to);
  }
  return [...sides.values()];
}

/** Sorts the ends at one side by where their lines come from, and gives each its place. A line that comes only to carry something moves none of those that stand: it ends beside them. */
function placeEnds(ends) {
  const [{ one, flat }] = ends;
  const size = flat ? one.r.h : one.r.w;
  const step = Math.min(roomForCargo(ends), (size - 40) / (ends.length - 1));
  ends.sort((p, q) => p.at - q.at || p.far - q.far || p.line.lane - q.line.lane);
  const place = (some) =>
    some.forEach((end, i) => {
      end.line[end.name] = (i - (some.length - 1) / 2) * step;
    });
  const isPassing = (end) => end.line.link.passing;
  const standing = ends.filter((end) => !isPassing(end));
  if (!standing.length || standing.length === ends.length) {
    place(ends);
    return;
  }
  if (!areOfOnePair(standing)) place(standing);

  const most = Math.max(0, size / 2 - 20);
  const placeOf = (end) => end && (end.line[end.name] ?? 0);
  ends.forEach((end, i) => {
    if (!isPassing(end)) return;
    const before = placeOf(ends[i - 1]);
    const after = placeOf(ends.slice(i + 1).find((other) => !isPassing(other)));
    end.line[end.name] = clamp(between(before, after, step), -most, most);
  });
}

/** From end to end so much that what travels on two of the lines at once does not touch. */
function roomForCargo(ends) {
  const sizes = ends
    .map(({ flat, line: { cargo } }) => {
      if (flat) return cargo.load ? cargo.deep : cargo.high;
      return cargo.load || cargo.chip;
    })
    .filter(Boolean);
  return Math.max(LEAST_STEP_PX, sizes.length > 1 ? Math.max(...sizes) + 14 : 0);
}

function between(before, after, step) {
  if (before === undefined) return after - step;
  return after === undefined ? before + step : (before + after) / 2;
}

/** Two neighbours change places where their lines cross and would not do so then. */
function uncrossEnds(ends, frame) {
  for (let round = 1; round < ends.length; round++)
    for (let i = 1; i < ends.length; i++) {
      const [p, q] = [ends[i - 1], ends[i]];
      const areAlike = !p.line.link.passing === !q.line.link.passing;
      const before = crossings(p.line.path, q.line.path);
      if (!before || p.line === q.line || !areAlike) continue;
      changePlaces(p, q, frame);
      if (crossings(p.line.path, q.line.path) < before) [ends[i - 1], ends[i]] = [q, p];
      else changePlaces(p, q, frame);
    }
}

function changePlaces(p, q, frame) {
  [p.line[p.name], q.line[q.name]] = [q.line[q.name], p.line[p.name]];
  priceWay(p.line, frame);
  priceWay(q.line, frame);
}
