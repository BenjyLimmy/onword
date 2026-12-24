// The ways the line of a graph can take.

import { clamp, mix } from '../../part/index.js';
import { CLEAR, middle, rounded, straight, swing } from '../shared/way-geometry.js';

/** From a node to where its line begins: closer than an arrowhead stands. */
const START_PX = 3;
/** How far out a line to itself goes, and half its width. */
const LOOP = { out: 78, half: 34 };
/** From a node to a line that goes back round the outside. */
const OUTSIDE_PX = 40;

export const flipped = (r) => ({ x: r.y, y: r.x, w: r.h, h: r.w });
const swapAxes = (way) => way.map(([x, y]) => [y, x]);

/** The points of a line for where its two ends are now. Inside, x runs along the direction of the graph. */
export function edgeWay(spec, up) {
  if (spec.kind === 'arc') return ringWay(spec, up.outline(spec.a), up.outline(spec.b));
  const see = (node, piece) => {
    const own = piece && up.of(piece);
    const r = own?.a > 0.01 ? own : up.of(node);
    const box = up.outline(node);
    return spec.down ? { r: flipped(r), box: flipped(box) } : { r, box };
  };
  const way = wayBetweenLayers(spec, see(spec.a, spec.piece), see(spec.b));
  return spec.down ? swapAxes(way) : way;
}

function wayBetweenLayers(spec, a, b) {
  if (spec.kind === 'line')
    return straight(a.r, b.r, { boxA: a.box, boxB: b.box, shift: spec.lane });
  if (spec.kind === 'loop') return loopWay(a);
  if (spec.kind === 'back') return outerWay(spec, a, b);
  return bentWay(spec, a, b);
}

/** From a node to itself. */
function loopWay({ r, box: { y } }) {
  const [x] = middle(r);
  const [left, right] = [x - LOOP.half, x + LOOP.half];
  return rounded(
    [
      [left, y - START_PX],
      [left, y - LOOP.out],
      [right, y - LOOP.out],
      [right, y - CLEAR],
    ],
    LOOP.half,
  );
}

/** Back round the outside: straight out where nothing is beyond the node, else through the gap beside it. */
function outerWay({ side, beside: [gapA, gapB], level }, a, b) {
  const edgeOf = ({ box }) => (side > 0 ? box.y + box.h : box.y);
  const outer = side > 0 ? Math.max : Math.min;
  const y = outer(level, edgeOf(a) + side * OUTSIDE_PX, edgeOf(b) + side * OUTSIDE_PX);
  const [ax, ay] = middle(a.r);
  const [bx, by] = middle(b.r);
  const first =
    gapA === null
      ? [
          [ax, edgeOf(a) + START_PX * side],
          [ax, y],
        ]
      : [
          [a.box.x + a.box.w + START_PX, ay],
          [gapA, ay],
          [gapA, y],
        ];
  const last =
    gapB === null
      ? [
          [bx, y],
          [bx, edgeOf(b) + CLEAR * side],
        ]
      : [
          [gapB, y],
          [gapB, by],
          [b.box.x - CLEAR, by],
        ];
  return rounded([...first, ...last], 32);
}

/** From layer to layer, in calm bends in the gaps between them. `out`, `into`: where the gaps begin and end; `via`: [from, to, across] of its place in each layer between. */
function bentWay({ lane = 0, out, into, via = [] }, a, b) {
  const start = a.box.x + a.box.w;
  const end = b.box.x - CLEAR;
  const [, by] = middle(b.r);
  const y1 = by + lane;
  const y0 = via.length ? middle(a.r)[1] + lane : startLevel(a, y1, lane);
  if (!via.length && Math.abs(y0 - y1) < 1)
    return [
      [start + CLEAR, y0],
      [end, y1],
    ];
  const way = [[start + START_PX, y0]];
  const goTo = (x, y, tip) => {
    const last = way.at(-1);
    if (Math.abs(last[1] - y) < 0.5) way.push([x, y]);
    else way.push(...swing(last, [x, y], false, tip).slice(1));
  };
  if (out > start + 12 && out < end) way.push([out, y0]);
  for (const [from, to, y] of via) {
    goTo(from, y, 0);
    if (to > from) way.push([to, y]);
  }
  const last = Math.min(into - CLEAR, end);
  const hasRoom = end - last > 30;
  if (hasRoom) {
    goTo(last > way.at(-1)[0] ? last : end, y1, 0);
    way.push([end, y1]);
  } else goTo(end, y1, 26);
  return way;
}

/** A line that is nearly straight is straight, as long as it starts at its own thing. */
function startLevel(a, y1, lane) {
  const [, middleY] = middle(a.r);
  const off = y1 - middleY - lane;
  const near = Math.min(30, a.r.h / 2 - 14);
  const share = near <= 0 ? 0 : clamp((2.2 * near - Math.abs(off)) / (1.2 * near));
  return middleY + lane + off * share;
}

/** Along the ring the nodes stand on. */
function ringWay({ ring: [x, y, rx, ry] }, a, b) {
  const angleOf = (r) => {
    const [u, v] = middle(r);
    return Math.atan2((v - y) / ry, (u - x) / rx);
  };
  const from = angleOf(a);
  let to = angleOf(b);
  while (to <= from) to += 2 * Math.PI;
  const isClearOf = (r, [u, v]) =>
    u < r.x - CLEAR || u > r.x + r.w + CLEAR || v < r.y - CLEAR || v > r.y + r.h + CLEAR;
  const way = [];
  for (let i = 0; i <= 72; i++) {
    const angle = mix(from, to, i / 72);
    const point = [x + rx * Math.cos(angle), y + ry * Math.sin(angle)];
    if (isClearOf(a, point) && isClearOf(b, point)) way.push(point);
  }
  return way.length > 1 ? way : straight(a, b);
}
