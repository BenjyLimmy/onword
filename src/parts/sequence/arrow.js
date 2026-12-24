// The arrow of a message: from where to where it runs, and drawing it.

import { clamp, dot, mix, smooth } from '../../part/index.js';
import { ARROW_DEPTH_PX, ARROW_GAP_PX } from './measures.js';

/** How far a lost message gets into the gap between two lanes: past other lanes, or in the first gap. */
const LOST_AFTER_LANES = 0.4;
const LOST_AT_ONCE = 0.62;

/** Of a message: `y`, where its arrow begins and ends, `dir`: 1 to the right, -1 to the left, the lanes it `passes`, and where its word comes to `rest`. */
export function arrowOf(node, s, up) {
  const { xs } = up;
  const [a, b] = node.ends.map((end) => up.lanes.indexOf(end));
  const dir = Math.sign(b - a);
  const passes = [];
  for (let i = a + dir; i !== b; i += dir) passes.push(xs[i]);
  let end = xs[b] - dir * ARROW_GAP_PX;
  if (s.lost) {
    const gaps = Math.abs(b - a);
    const last = a + dir * Math.min(gaps - 1, Math.floor(gaps * 0.62));
    end = mix(xs[last], xs[last + dir], gaps > 1 ? LOST_AFTER_LANES : LOST_AT_ONCE);
    passes.length = Math.max(0, Math.abs(last - a));
  }
  const [p, q] = node.load && !s.lost ? [xs[b - dir], xs[b]] : [xs[a], xs[a + dir]];
  const depth = s.high > 1 ? up.step * s.high * 0.5 + 6 : ARROW_DEPTH_PX;
  return {
    y: up.top + s.row * up.step + depth,
    begin: xs[a] + dir * ARROW_GAP_PX,
    end,
    dir,
    passes,
    rest: (p + q) / 2,
  };
}

/** Along y = 0, as far as `s.go` says. */
export function drawArrow(pen, s, { begin, end, dir, passes }, stroke) {
  const tip = mix(begin, end, s.go);
  if (Math.abs(tip - begin) > 1) {
    const line = [
      [begin, 0],
      [tip, 0],
    ];
    pen.arrow(line, { stroke, width: 'normal', dash: s.back, head: s.lost ? 'none' : 'end' });
  }
  for (const x of passes) {
    const scale = smooth(clamp(((tip - x) * dir) / 40));
    if (scale) pen.group({ x, y: 0, scale }, () => dot(pen, 0, 0, { r: 9, colour: stroke }));
  }
  if (s.lost && s.go > 0.96) drawCross(pen, end + dir * 26, stroke, clamp((s.go - 0.96) / 0.04));
}

function drawCross(pen, x, stroke, upTo) {
  for (const y of [13, -13]) pen.line(x - 13, -y, x + 13, y, { stroke, width: 'normal', upTo });
}
