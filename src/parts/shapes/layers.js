// Which shape lies over which, through the film.
import { clamp, isLive, rig } from '../../part/index.js';
import { clock, setClock } from '../../time/index.js';
import { shapesMeet, signedArea } from './polygons.js';

const everHad = (shape, name, test) =>
  shape.tracks[name].values().some((v) => isLive(v) || test(v));

/** Whether it ever hides what lies under it: a line and an outline do not. */
const everCovers = (shape) =>
  !shape.def.open &&
  everHad(shape, 'fill', (v) => v > 0) &&
  everHad(shape, 'state', (v) => v !== 'ghost');

const isVisibleAt = (shape, t) =>
  shape.homes[0]?.t <= t && Math.max(shape.seen.target(t), shape.seen.at(t)) > 0.01;

const areaSeen = (shape) =>
  Math.abs(shape.geometry().rings.reduce((sum, ring) => sum + signedArea(ring), 0));

/**
 * Every moment at which a shape comes or moves, in their order; what comes goes before what moves.
 */
function eventsOf(shapes) {
  const events = [];
  for (const shape of shapes) {
    const { keys } = shape.seen;
    keys.forEach(({ t, to }, i) => {
      const comes = to > 0 && !(keys[i - 1]?.to > 0);
      if (comes) events.push({ t: Math.max(t, shape.homes[0].t), shape, moves: 0 });
    });
    for (const t of new Set(shape.movedAt)) events.push({ t, shape, moves: 1 });
  }
  return events.sort((a, b) => a.t - b.t || a.moves - b.moves);
}

/**
 * The places among the others between which a shape
 * may go: what it is seen over or under stays there.
 */
function boundsAmong(others, order, shape, t) {
  let low = 0;
  let high = others.length;
  if (!order.includes(shape) || shape.seen.at(t) <= 0.01) return [low, high];
  setClock(t);
  others.forEach((other, i) => {
    if (!isVisibleAt(other, t) || !shapesMeet(shape.geometry(), other.geometry())) return;
    if (order.indexOf(other) < order.indexOf(shape)) {
      low = i + 1;
    } else {
      high = Math.min(high, i);
    }
  });
  return [low, high];
}

/**
 * Its place among the others: right over what it was
 * cut from, or else under the first that is smaller.
 */
function placeAmong(others, { shape, moves, t }) {
  setClock(t + 1e-4, true);
  if (!moves && others.includes(shape.cutFrom)) return others.indexOf(shape.cutFrom) + 1;
  if (!everCovers(shape)) return others.length;
  const smaller = others.findIndex(
    (other) => isVisibleAt(other, t) && areaSeen(other) < 0.99 * areaSeen(shape),
  );
  return smaller < 0 ? others.length : smaller;
}

export const layerVerbs = {};

/**
 * All there is, from the bottom to the top, from every moment on at which
 * something comes or moves: it goes under what is smaller and over what is
 * as large or larger. Two that are seen over each other never change places.
 */
export function layersThroughFilm(board) {
  const { film } = rig;
  if (board.drawOrder?.film === film) return board.drawOrder;
  const { t: now, settled } = clock;
  const shapes = [...board.ever].filter((x) => x.geometry && x.homes.length);
  const rest = [...board.ever].filter((x) => !shapes.includes(x));
  const list = Object.assign([{ t: -Infinity, all: board.ever }], { film });
  let order = [];
  try {
    for (const event of eventsOf(shapes)) {
      const { t, shape, moves } = event;
      if (moves && !order.includes(shape)) continue;
      const others = order.filter((x) => x !== shape);
      const [low, high] = boundsAmong(others, order, shape, t);
      const at = clamp(placeAmong(others, event), low, high);
      order = [...others.slice(0, at), shape, ...others.slice(at)];
      const later = shapes.filter((x) => !order.includes(x));
      list.push({ t, all: new Set([...later, ...order, ...rest]) });
    }
  } finally {
    setClock(now, settled);
  }
  board.drawOrder = list;
  return list;
}
