// The piece in a frame at which a line and a message aim.

import { clamp, rig, standsIn } from '../../part/index.js';
import { titleBox } from '../shared/frame-titles.js';
import { outerFramedPart } from '../shared/homes.js';
import { extentAcross, firstMet, isOpenFrame, levelPlaceIn } from '../shared/things-in-frame.js';
import { travelSizes } from './cargo.js';
import { isFlatSide, SIDES } from './ends.js';
import { pathOf } from './path.js';

/** Events that change nothing in a thing. */
const POINTING = new Set(['journey', 'mark', 'focus', 'camera', 'leave']);

/** Gives each message its `aim`: the piece of a frame that changes when it has come there, if it is one piece. The message goes on to that. */
export function findAims(film, setClock, def) {
  for (const link of film.overlays)
    if (link.def === def)
      for (const message of link.ever) message.aim = aimOf(message, film, setClock);
}

function aimOf(message, film, setClock) {
  const { node: frame, t } = message.goal ?? {};
  if (!frame?.def.layout) return null;
  let first = Infinity;
  const changed = new Set();
  for (const event of film.events) {
    const isChange = event.node && event.node !== message && !POINTING.has(event.kind);
    const isOnArrival = event.t >= t - 0.06 && event.t <= Math.min(t + 1.5, first + 0.02);
    if (!isChange || !isOnArrival) continue;
    setClock(event.t + 0.001);
    if (!standsIn(event.node, frame)) continue;
    if (event.t < first - 0.02) changed.clear();
    first = Math.min(first, event.t);
    const isWhole = event.kind === 'enter' || event.node === frame;
    changed.add(isWhole ? null : outerFramedPart(event.node));
  }
  const [piece] = changed;
  const isOnePiece = changed.size === 1 && piece && piece !== frame && !piece.def.overlay;
  return isOnePiece ? piece : null;
}

/** The piece to which all go in this picture that travel on this line to a frame. */
export function commonAim(link, picture) {
  const goesThere = ({ goal }) =>
    goal?.node.def.layout && (!picture || (goal.t >= picture.from && goal.t < picture.to));
  const aims = new Set([...link.ever].filter(goesThere).map((message) => message.aim));
  return aims.size === 1 ? [...aims][0] : null;
}

/** A line to a frame ends level with the thing in it behind which a message can go, where that is near. */
export function endInFrame(line, at) {
  const { way, a, b } = line;
  const { chip, high, load } = travelSizes(line.link, rig.film.pen());
  const flat = isFlatSide(way.from);
  const size = flat ? high : chip;
  const isFree = way.kind === 'swing' && !way.lane && way.sa === undefined && way.sb === undefined;
  if (!isFree || !size || load) return;
  for (const [name, end, side, tip] of [
    ['sb', b, way.to, line.path.at(-1)],
    ['sa', a, way.from, line.path[0]],
  ]) {
    if (!end.node.framed || !isOpenFrame(end.node)) continue;
    const [x, y] = SIDES[side];
    const level = tip[flat ? 1 : 0];
    const front = { flat, sign: -(flat ? x : y), level, size };
    const [from, long] = extentAcross(end.r, front);
    const best = levelOfAim(line, end, at, front) ?? levelPlaceIn(end.node, at, front, long * 0.3);
    if (Math.abs(best - level) < 0.5) continue;
    way[name] = best - (from + long / 2);
    line.path = pathOf(way, a, b, way.lane);
    return;
  }
}

/** The level at which a line into a frame leads to the piece that changes when something has come over it. */
function levelOfAim({ aim }, end, at, front) {
  if (!aim || rig.film.presence(aim) < 0.4) return null;
  const { flat, sign, level, size } = front;
  const [from, long] = extentAcross(at.of(aim), front);
  const best =
    long >= size ? clamp(level, from + size / 2, from + long - size / 2) : from + long / 2;
  if (!flat && sign > 0 && end.node.framed) {
    const title = titleBox(rig.film.pen(), end.node, at.of(end.node));
    const isOverTitle = best - size / 2 < title.x + title.most + 12 && best + size / 2 > title.x;
    if (isOverTitle) return null;
  }
  return firstMet(end.node, at, { ...front, level: best })?.[0] === aim ? best : null;
}
