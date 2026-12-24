// From a way that was chosen to its points.

import { clamp, smooth } from '../../part/index.js';
import { CLEAR, rounded, straight, swing } from '../shared/way-geometry.js';
import { facingLevel, isFlatSide, SIDES, sidePoint } from './ends.js';

const LOOP_PX = 84;
/** From a thing to where its line begins: closer than an arrowhead stands. */
export const START_PX = 3;

/** Whether a way goes round something. */
export const goesRound = ({ kind }) => kind === 'bridge' || kind === 'loop';

/** How far a line has bent from one way into the next: out of the way before something comes in between, and back when it is gone. */
export function bendProgress(now, next, p) {
  if (goesRound(next) && !goesRound(now)) return smooth(clamp(p / 0.6));
  if (goesRound(now) && !goesRound(next)) return smooth(clamp((p - 0.4) / 0.6));
  return smooth(clamp(p));
}

/** The points of a way that was chosen: { kind, from, to, rise }, for where the two things are now. */
export function pathOf(way, a, b, lane) {
  if (way.kind === 'loop') return loopPath(way, a, lane);
  if (way.kind === 'direct') return straight(a.r, b.r, { boxA: a.box, boxB: b.box, shift: lane });
  if (way.kind === 'swing') return swingPath(way, a, b, lane);
  const start = sidePoint(a, way.from, way.sa ?? lane, START_PX);
  const end = sidePoint(b, way.to, way.sb ?? lane, CLEAR);
  if (way.kind === 'bridge') return bridgePath(way, a, b, start, end);
  const corner = isFlatSide(way.from) ? [end[0], start[1]] : [start[0], end[1]];
  return rounded([start, corner, end], 110);
}

/** From a thing to itself. */
function loopPath({ from, at = 0 }, { r, box }, lane) {
  const size = isFlatSide(from) ? r.h : r.w;
  const [x, y] = sidePoint({ r, box }, from, at * size);
  const [u, v] = SIDES[from];
  const half = Math.min(44, size / 3);
  const alongX = Math.abs(v) * half;
  const alongY = Math.abs(u) * half;
  const out = LOOP_PX + Math.abs(lane) * 40;
  const start = [x - alongX + u * START_PX, y - alongY + v * START_PX];
  return rounded(
    [
      start,
      [start[0] + u * out, start[1] + v * out],
      [x + alongX + u * out, y + alongY + v * out],
      [x + alongX + u * CLEAR, y + alongY + v * CLEAR],
    ],
    40,
  );
}

/** Between sides that face each other: straight if it can be, else in one calm bend. */
function swingPath(way, a, b, lane) {
  const { from, to, sa, sb } = way;
  const flat = isFlatSide(from);
  const axis = flat ? 1 : 0;
  const p = sidePoint(a, from, sa ?? lane, CLEAR);
  const q = sidePoint(b, to, sb ?? lane, CLEAR);
  const level = facingLevel(a.r, b.r, flat);
  if (sa !== undefined || sb !== undefined) {
    // several lines end at one side: each has its own place there, and stays straight if it can
    if (level !== null) straighten(way, p, q, a, b);
    if (Math.abs(p[axis] - q[axis]) < 1) return [p, q];
  } else if (level !== null) {
    const levelIn = ({ r }) => {
      const [start, long] = flat ? [r.y, r.h] : [r.x, r.w];
      return clamp(level + lane, start + 14, start + long - 14);
    };
    p[axis] = levelIn(a);
    q[axis] = levelIn(b);
    if (Math.abs(p[1] - q[1]) < 1 || Math.abs(p[0] - q[0]) < 1) return [p, q];
  }
  const start = sidePoint(a, from, sa ?? lane, START_PX);
  start[axis] = p[axis];
  return swing(start, q, !flat);
}

/** Moves the one end that has no place of its own level with the other. */
function straighten({ from, sa, sb }, p, q, a, b) {
  const flat = isFlatSide(from);
  const axis = flat ? 1 : 0;
  const canMove = ({ r }) => Math.abs(p[axis] - q[axis]) < (flat ? r.h : r.w) / 2 - 14;
  if (sa === undefined && canMove(a)) p[axis] = q[axis];
  else if (sb === undefined && canMove(b)) q[axis] = p[axis];
}

/** Out at one side, along past what is between, and back in at the same side of the other. */
function bridgePath({ from, rise }, a, b, start, end) {
  const [u, v] = SIDES[from];
  const sign = u || v;
  const edgeOf = ({ box }) => {
    const [near, long] = v ? [box.y, box.h] : [box.x, box.w];
    return sign < 0 ? near : near + long;
  };
  const outer = sign < 0 ? Math.min : Math.max;
  const level = outer(edgeOf(a), edgeOf(b)) + sign * rise;
  const turns = v
    ? [
        [start[0], level],
        [end[0], level],
      ]
    : [
        [level, start[1]],
        [level, end[1]],
      ];
  return rounded([start, ...turns, end], 40);
}
