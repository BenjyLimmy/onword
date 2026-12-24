// Every way a line could take. `extra`: what a way costs beside its length.

import { LIFT } from '../../layout/index.js';
import { isFlatSide, SIDES } from './ends.js';

const OPPOSITE = { right: 'left', left: 'right', top: 'bottom', bottom: 'top' };
/** Under this room between two things a straight line is short. */
const SHORT_GAP_PX = 90;
/** Two things so far from each other are clearly side by side. */
const APART_PX = 30;
/** More than a line costs that bends round all else in the picture: only what runs through something or leaves the frame is worse. */
const FROM_BEHIND = 3000;

/** The ways a line can take past what is between: a straight line or one bend, else round it. Of a loop: round which corner. */
export function candidateWays(line) {
  const all = everyWay(line);
  const [from, to] = line.sides;
  if (!from && !to) return all;
  const fits = all.filter((way) => (!from || way.from === from) && (!to || way.to === to));
  return fits.length ? fits : waysBetweenSides(from, to);
}

/** The author chose a side: any way from there to there. */
function waysBetweenSides(from, to) {
  const sides = Object.keys(SIDES);
  const starts = from ? sides.filter((side) => side === from) : sides;
  const ends = to ? sides.filter((side) => side === to) : sides;
  return starts.flatMap((start) =>
    ends.map((end) => ({
      kind: OPPOSITE[start] === end ? 'swing' : 'corner',
      from: start,
      to: end,
      extra: 0,
    })),
  );
}

function everyWay(line) {
  const { a, b } = line;
  if (a.node === b.node) return loopWays();
  const gaps = {
    right: b.box.x - a.box.x - a.box.w,
    left: a.box.x - b.box.x - b.box.w,
    bottom: b.box.y - a.box.y - a.box.h,
    top: a.box.y - b.box.y - b.box.h,
  };
  return [
    ...swingWays(line, gaps),
    ...cornerWays(gaps),
    ...bridgeWays(line, gaps),
    { kind: 'direct', extra: 1500 },
  ];
}

const loopWays = () =>
  ['top', 'right', 'bottom', 'left'].flatMap((from, i) =>
    [0, 0.25, -0.25].map((at) => ({ kind: 'loop', from, at, extra: i * 30 + Math.abs(at) * 40 })),
  );

function swingWays(line, gaps) {
  const largest = Math.max(...Object.values(gaps));
  return Object.keys(gaps)
    .filter((side) => gaps[side] > 30)
    .flatMap((side) => {
      const gap = gaps[side];
      const extra = (largest - gap) * 0.8 + (gap < SHORT_GAP_PX ? 90 : 0);
      const way = { kind: 'swing', from: side, to: OPPOSITE[side], extra };
      return [
        way,
        ...(way.from === 'top' ? waysPastTitles(way, 'sa', line.a, line) : []),
        ...(way.to === 'top' ? waysPastTitles(way, 'sb', line.b, line) : []),
      ];
    });
}

/** From above into a frame: past the end of its title. */
function waysPastTitles(way, end, { r }, { solid, cargo }) {
  const room = Math.max(26, Math.max(cargo.chip, cargo.load) / 2 + 10);
  return solid
    .filter(({ title, node, x }) => title && node.framed && x < r.x + r.w)
    .map(({ x, w, most }) => x + (most ?? w) + room - r.x - r.w / 2)
    .filter((shift) => shift > 0 && shift < r.w / 2 - 14)
    .map((shift) => ({ ...way, [end]: shift, extra: way.extra + 20 }));
}

function cornerWays(gaps) {
  const ways = [];
  for (const side of ['right', 'left'])
    for (const end of ['top', 'bottom']) {
      const hasRoom = gaps[side] > -40 && gaps[end] > -40 && gaps[side] + gaps[end] > 60;
      if (!hasRoom) continue;
      ways.push(
        { kind: 'corner', from: side, to: OPPOSITE[end], extra: 200 },
        { kind: 'corner', from: end, to: OPPOSITE[side], extra: 200 },
      );
    }
  return ways;
}

function bridgeWays(line, gaps) {
  return ['top', 'bottom', 'right', 'left'].map((side) => {
    const isOnOtherLane = line.lane * -signOf(side) > 0;
    const passesOneOfTheTwo = gaps[side] > APART_PX || gaps[OPPOSITE[side]] > APART_PX;
    return {
      kind: 'bridge',
      from: side,
      to: side,
      rise: riseOf(side, line),
      extra: 320 + (isOnOtherLane ? 300 : 0) + (passesOneOfTheTwo ? FROM_BEHIND : 0),
    };
  });
}

const signOf = (side) => (side === 'top' || side === 'left' ? -1 : 1);

/** How far out a way along this side has to go to pass everything that stands there. */
function riseOf(side, { a, b, solid, frames }) {
  const sign = signOf(side);
  const flat = isFlatSide(side);
  /** From the inner to the outer edge of a box, counted outwards. */
  const depthOf = (r) => {
    const [from, long] = flat ? [r.x, r.w] : [r.y, r.h];
    return [from * sign, (from + long) * sign].sort((p, q) => p - q);
  };
  const widthOf = (r) => (flat ? [r.y, r.h] : [r.x, r.w]);
  const middleOf = (r) => widthOf(r)[0] + widthOf(r)[1] / 2;
  const [first, last] = [middleOf(a.r), middleOf(b.r)].sort((p, q) => p - q);
  const near = [...solid, ...frames].filter((r) => {
    const [from, long] = widthOf(r);
    return from < last + 20 && from + long > first - 20;
  });
  const base = Math.max(depthOf(a.box)[1], depthOf(b.box)[1]);
  let level = base + LIFT;
  for (let i = 0; i <= near.length; i++)
    for (const r of near) {
      const [inner, outer] = depthOf(r);
      if (level > inner - 28 && level < outer + 28) level = outer + 44;
    }
  return level - base;
}
