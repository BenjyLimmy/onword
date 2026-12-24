// The lines that go round the things of a row or column, and find no room there because something else stands too close.

import { chainOf, holderAt, standsIn } from '../../part/index.js';
import { roomAround } from './lines.js';
import { priceWays, sidesOf } from './standing.js';

/** A way that costs so much more than it would with nothing beyond its row is a bad one: it leaves on the wrong side, runs through something, or leaves the frame. */
const FAR_WORSE = 1000;

/** Writes down for the next run of the film where such a line would run if there were room: the layout then makes it, and the line can stay where it is. */
export function askForRoom(film, line) {
  const { link, leg, way, before } = line;
  const hasTurned = before?.way.kind === 'bridge' && sidesOf(before.way) !== sidesOf(way);
  if (!hasTurned && way.kind !== 'bridge' && way.kind !== 'direct') return;
  const flow = commonFlow(line);
  if (!flow) return;
  const free = freeOfOthers(line, flow);
  priceWays([free], null, new Map());
  const isHindered =
    hasTurned || riseOf(line, way) > riseOf(free, way) || isFarWorse(way, free.least);
  const wished = free.ways.find((other) => other.alone === free.least);
  const isOutwards = flow.isRow === (wished.from === 'top' || wished.from === 'bottom');
  if (!isHindered || wished.kind !== 'bridge' || !isOutwards) return;
  const now = line.ways.find((other) => sidesOf(other) === sidesOf(wished));
  if (now.rise <= wished.rise && !isFarWorse(now, free.least)) return;
  const asked = { line: film.overlays.indexOf(link), leg, side: wished.from };
  film.detours.set(Object.values(asked).join(' '), asked);
}

const isFarWorse = ({ alone }, least) => alone > least + FAR_WORSE;

/** How far out a way round what stands there goes at the side of this one; 0 when it is no such way. */
const riseOf = ({ ways }, { kind, from }) =>
  ways.find((way) => kind === 'bridge' && way.kind === kind && way.from === from)?.rise ?? 0;

/** The innermost layout in which both ends stand, if it is a row or a column. */
function commonFlow({ a, b }) {
  const holders = chainOf(holderAt(a.node), holderAt);
  const node = chainOf(holderAt(b.node), holderAt).find((up) => holders.includes(up));
  if (!['row', 'col'].includes(node?.def.name)) return null;
  return { node, isRow: node.def.name === 'row' && !node.stacked };
}

/** The same line where nothing stands but the things of this layout, and no frame of the picture is near. */
function freeOfOthers(line, { node }) {
  const isInside = (r) => standsIn(r.node, node);
  const solid = line.solid.filter(isInside);
  const near = roomAround(solid, line.a, line.b);
  return { ...line, solid, near, frames: line.frames.filter(isInside), key: '' };
}
