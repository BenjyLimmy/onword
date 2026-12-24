// The room that lines need: between two things, and round a picture.
import { chainOf } from '../part/index.js';
import { current } from './current.js';

/** How far beside all that stands there a line runs that goes round it. */
export const LIFT = 66;

const GAPS = { normal: 72, near: 24, none: 0 };
// px between two things; in a picture that is too large otherwise. The sign at the corner of a box
// needs 22
const CLOSE = { normal: 36, near: 22, none: 0 };

/** Where it stands at t, or last in this picture. */
const homeIn = (node, t = Infinity) =>
  node.homes.findLast((home) => home.t < current.t1 && home.t <= t);

const holderOf = (n, t) => homeIn(n, t)?.parent ?? n.maker ?? n.owner;

/**
 * How wide and high the picture may be at this scale so that lines that go round it stay in the
 * frame.
 */
export function roomForDetours(k) {
  const most = [Infinity, Infinity];
  for (const link of current.links)
    for (let i = 1; i < (link.ends?.length ?? 0); i++) {
      const layout = goesRound(link.ends[i - 1], link.ends[i]);
      if (!layout) continue;
      const across = layout.def.name === 'row' && !layout.stacked;
      const tag = link.def.tag?.call(link, current.pen, !across) ?? 0;
      const axis = across ? 1 : 0;
      const room = (axis ? 1080 : 1920) - 2 * k * (LIFT + Math.max(tag / 2 + 24, 30));
      most[axis] = Math.min(most[axis], room);
    }
  return most;
}

/**
 * The row or column round whose other things a line between these two has to go, if there is one.
 */
function goesRound(one, other) {
  const [a, b] = [one, other].map((n) => chainOf(n, holderOf));
  const common = a.find((n) => b.includes(n));
  if (!['row', 'col'].includes(common?.def.name)) return null;
  const list = common.ever ? [...common.members.target(current.phase?.t ?? current.t0)] : [];
  const [p, q] = [a, b].map((c) => c[c.indexOf(common) - 1]);
  const [m, n] = [list.indexOf(p), list.indexOf(q)];
  if (m < 0 || n < 0) return null;
  const across = common.def.name === 'row' && !common.stacked;
  const straight =
    Math.abs(m - n) === 1 && isAtEdge(one, p, across, m < n) && isAtEdge(other, q, across, n < m);
  return straight ? null : common;
}

/**
 * Room between two neighbours: more when a line runs there. `least` is what the line needs, `wish`
 * what it takes where the frame has it.
 */
export function gapBetween(a, b, across, name = 'normal') {
  const size = current.close ? CLOSE : GAPS;
  const own = size[name] ?? size.normal;
  const room = { least: own, wish: own };
  const before = [a].flat();
  const after = [b].flat();
  for (const link of current.links)
    for (let i = 1; i < link.ends.length; i++) {
      const ends = [link.ends[i - 1], link.ends[i]];
      if (!momentsOf(link).some((at) => runsBetween(ends, before, after, across, at))) continue;
      const least = link.def.room.call(link, current.pen, across, current);
      const wish = link.def.wish?.call(link, current.pen, across, current) ?? least;
      if (least > room.least) room.by = link;
      room.least = Math.max(room.least, least);
      room.wish = Math.max(room.wish, least, wish);
    }
  return room;
}

/**
 * Whether a line with these ends runs from one of the things before a gap to one of those after it.
 */
const runsBetween = (ends, before, after, across, at) =>
  before.some((a) =>
    after.some((b) => {
      const [p, q] = standsUnder(ends[0], a, at) ? ends : [ends[1], ends[0]];
      return (
        standsUnder(p, a, at) &&
        standsUnder(q, b, at) &&
        isAtEdge(p, a, across, true, at) &&
        isAtEdge(q, b, across, false, at)
      );
    }),
  );

/**
 * The moments of this picture at which a line that is to be seen has its ends somewhere else than
 * before: it needs its room wherever it runs, not only where its ends stand last.
 */
function momentsOf(link) {
  if (link.standing?.now !== current) {
    const on = (t) => t >= current.t0 && t < current.t1 && link.seen.target(t) !== 0;
    const times = [
      current.t0,
      ...link.seen.keys.map((key) => key.t),
      ...link.ends.flatMap(movesOf),
    ];
    link.standing = { now: current, list: [...new Set(times)].filter(on) };
  }
  return link.standing.list;
}

function movesOf(node) {
  const holder = node.maker ?? node.owner;
  return [
    ...node.homes.flatMap((home) => [home.t, ...(home.parent ? movesOf(home.parent) : [])]),
    ...(holder ? movesOf(holder) : []),
  ];
}

function standsUnder(x, box, t) {
  for (let n = x; n; n = holderOf(n, t)) if (n === box) return true;
  return false;
}

/**
 * Whether nothing stands between x and the end (or the start) of this box in the direction of the
 * flow. If something does, the line goes round and not through this gap.
 */
function isAtEdge(x, box, across, end, t) {
  let n = x;
  while (n !== box) {
    const up = holderOf(n, t);
    if (!up) return true;
    const kid = n;
    const outermost = (at) => {
      const list = up.members.target(at);
      return list.length < 2 || !list.includes(kid) || list.at(end ? -1 : 0) === kid;
    };
    if (flowsAcross(up, across) && !outermost(current.phase?.t ?? current.t0) && !outermost(t))
      return false;
    n = up;
  }
  return true;
}

/** Whether a layout puts its things one after the other in this direction. */
function flowsAcross({ def, stacked }, across) {
  if (def.name === 'row' && !stacked) return across;
  return (def.name === 'col' || def.name === 'row') && !across;
}
