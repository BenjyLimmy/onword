// What is seen of a line under another one that lies on it: a thin rim in its own colour.
import { clamp, LAST, rig, smooth } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { sharedStretches } from './curve-geometry.js';

/** 3 px on both sides of a curve: seen, and no line of its own. */
const RIM_WIDTH = 14;
/** Seconds in which the rim goes when one of the two sets out. */
const GOES_S = 0.2;
/** The kinds of prop that say where a line lies. */
const PLACES = ['shape', 'number', 'point'];

/** When a line changes its place: [from, until] of each change, also of a value that it follows. */
function changesOfPlace(node) {
  const own = node.names
    .filter((name) => PLACES.includes(node.kinds[name]))
    .flatMap((name) => node.tracks[name].keys)
    .filter(({ d }) => d > 0)
    .map(({ t, d }) => [t, t + d]);
  return [...own, ...[...(node.follows ?? [])].flatMap((value) => value.changes)];
}

/** 1 while a line lies still, 0 while it moves: where two of them meet jumps along them then. */
function stillness(node, t) {
  const shares = changesOfPlace(node)
    .filter(([from]) => from <= t)
    .map(([from, until]) =>
      t < until ? 1 - smooth(clamp((t - from) / GOES_S)) : smooth(clamp((t - until) / LAST.state)),
    );
  return Math.min(1, ...shares);
}

/** Under a line that another one lies on, a rim in its own colour, so that both are seen. */
export function drawOverlapBands(pen, node, s, up) {
  for (const other of node.liesOver ?? []) {
    const alpha =
      rig.film.presence(other) * Math.min(stillness(node, clock.t), stillness(other, clock.t));
    if (alpha < 0.01) continue;
    const mine = node.def.placeAlong.call(node, s, up);
    const theirs = other.def.placeAlong.call(other, other.read(), up);
    // without a colour of its own a dark rim would look like a mark on the other line
    const stroke = s.hue ? s.tone.line : 'faint';
    const pieces = sharedStretches(mine, theirs).flatMap(([from, to]) => mine.pieces(from, to));
    pen.group({ alpha }, () => {
      for (const points of pieces) pen.poly(points, { stroke, width: RIM_WIDTH, cap: 'flat' });
    });
  }
}
