// Everything that goes from one place to another, found by looking at the film many times a second.
import { STAGE } from '../draw/index.js';
import { oncePerFilm } from './once.js';
import { piecesOf, placeOf, speedOf, speedsAt } from './pieces.js';
import { parentAt } from './where.js';

/** Looks a second. */
export const RATE = 25;
/** A speed that can still be followed, in px a second: with words on it, and without. What is faster refuses the film. */
export const FASTEST = { words: 1500, plain: 4000 };
const STANDS = 60; // px a second that are no travel yet
const SWIFT = 220; // px a second from which on it draws the eye: less is only making room
const SHORT_PX = 80; // a way that is none
const FAR_PX = 200; // a way that draws the eye
const PIECE_JOIN_S = 0.35; // the pieces of one drawing that go on so soon after each other are one way
const EASING_PEAK = 1.875; // how much faster than on average the middle of a way is

/** Its highest speed as a share of the one that can still be followed. */
export const rush = ({ peak, words }) => peak / FASTEST[words ? 'words' : 'plain'];
export const isTooFast = (way) => rush(way) > 1;

/** Where a node is on the stage, or null when it is not seen there. */
function placeSeen(film, node, t) {
  if (node.homes[0].t > t || film.presence(node) < 0.3) return null;
  if (node.def.layout && !node.framedAt(t)) return null;
  const place = placeOf(film, node);
  const { x, y, w, h, k } = place;
  const isOnStage = x <= 1920 && y <= 1080 && x + w * k >= 0 && y + h * k >= 0;
  return k && isOnStage ? place : null;
}

/** Whether a value or a step changes a part at t. */
const isChanging = (node, t) =>
  !!node.changes?.some(([from, to]) => from <= t && to >= t - 1 / RATE);

/** What goes on by itself in a part at t. */
const flowIn = (node, t) => node.flows?.findLast((flow) => flow.t <= t && flow.until >= t);

/** How near a drawing is seen, and whether the screen shows a piece of it. */
function viewOf(film, node) {
  const [cx, cy, near] = film.viewOn(node);
  const [w, h] = [STAGE.w / 2 / near, STAGE.h / 2 / near];
  const shows = ([x0, y0, x1, y1]) => x1 > cx - w && x0 < cx + w && y1 > cy - h && y0 < cy + h;
  return { near, shows };
}

/**
 * What is seen at one look: key -> { node, piece, box, v }. A key is a node, or the name of a
 * piece of a drawing. `v`: the speed of a piece that was measured closely: a car that begins again
 * on the left, or a number that now stands at another bar, has not gone there. `near`: so many times
 * faster it goes on the screen, for the camera is near.
 */
function seenAt(film, nodes, t, before) {
  const seen = new Map();
  const drawings = [];
  film.at(t, () => {
    for (const node of nodes) {
      const place = placeSeen(film, node, t);
      if (!place) continue;
      const { x, y, w, h, k } = place;
      seen.set(node, { node, piece: false, box: [x, y, x + w * k, y + h * k] });
      if (node.def.name !== 'custom') continue;
      const flow = flowIn(node, t);
      const isMoved = isChanging(node, t);
      if (!flow && !isMoved) continue;
      const { near, shows } = viewOf(film, node);
      const pieces = piecesOf(film, node, place).filter(({ box }) => shows(box));
      drawings.push({ node, flow, isMoved, near, pieces });
    }
  });
  for (const { node, flow, isMoved, near, pieces } of drawings) {
    // by its name a piece may seem to go fast that is another one now, and only then it is looked at closely
    const isSwift = ({ key, box }) =>
      before.has(key) && near * Math.hypot(...speedOf(before.get(key).box, box, 1 / RATE)) > SWIFT;
    const speeds = pieces.some(isSwift) ? speedsAt(film, node, pieces, t) : new Map();
    for (const piece of pieces) {
      const { key, look, words, box } = piece;
      const v = isSwift(piece) ? (speeds.get(key) ?? [0, 0]) : undefined;
      seen.set(key, { node, piece: look, words, box, v, flow, isMoved, near });
    }
  }
  return seen;
}

/** Whether what a thing stands in takes it along, or folds it up. */
function isTakenAlong(moving, { node, piece, v }, t) {
  for (let up = piece ? node : parentAt(node, t); up; up = parentAt(up, t)) {
    const other = moving.get(up);
    if (other && Math.hypot(other.v[0] - v[0], other.v[1] - v[1]) < STANDS * 1.5) return true;
    const folded = up.tracks.folded?.at(t) ?? 0;
    if (folded > 0 && folded < 1) return true;
  }
  return false;
}

/** What moves by itself between two looks: key -> { node, piece, v, speed }. */
function movingAt(seen, before, t) {
  const moving = new Map();
  for (const [key, one] of seen) {
    if (!before.has(key)) continue;
    const own = one.v ?? speedOf(before.get(key).box, one.box, 1 / RATE);
    const v = own.map((x) => x * (one.near ?? 1));
    const speed = Math.hypot(...v);
    if (speed > STANDS) moving.set(key, { ...one, v, speed });
  }
  // one after the other: what is taken along itself takes nothing along
  for (const [key, one] of moving) if (isTakenAlong(moving, one, t)) moving.delete(key);
  return moving;
}

/** What goes different ways at one look: the pieces of one drawing are one thing, and so is what goes side by side. */
function differentWays(moving) {
  const ways = [];
  for (const one of moving) {
    const isSame = (way) =>
      way.node === one.node ||
      Math.hypot(way.v[0] - one.v[0], way.v[1] - one.v[1]) < 0.4 * Math.max(way.speed, one.speed);
    if (!ways.some(isSame)) ways.push(one);
  }
  return ways;
}

/** Looks at the whole film. @returns {{ runs, crowd, swift }} runs: every stretch in which one thing moved; per look: how many different ways, and the runs of the swift ones */
function watch(film) {
  const nodes = film.nodes.filter(
    ({ homes, nodes, def }) =>
      homes.length && !nodes && !def.overlay && !def.attach && def.name !== 'place' && !def.isSeat,
  );
  const runs = [];
  const running = new Map();
  const crowd = [];
  const swift = [];
  let before = new Map();
  for (let i = 0; i <= film.duration * RATE + 1; i++) {
    const t = i / RATE;
    const seen = seenAt(film, nodes, t, before);
    const moving = movingAt(seen, before, t);
    for (const [key, one] of moving) {
      const { node, piece, speed } = one;
      const known = running.get(key);
      // what flowed before something else in its drawing changed still flows
      if (one.isMoved && !known?.flow) one.flow = undefined;
      const { flow } = one;
      const run = known ?? {
        key,
        node,
        piece,
        words: !piece || one.words,
        flow,
        from: t - 1 / RATE,
        far: 0,
        speeds: [],
      };
      run.far += speed / RATE;
      run.speeds.push(speed);
      run.to = t;
      run.flow &&= flow; // the author made it go too
      running.set(key, run);
      one.run = run;
    }
    const ways = differentWays([...moving.values()].filter((one) => !one.flow));
    crowd.push(ways.length);
    swift.push(ways.filter((way) => way.speed > SWIFT).map((way) => way.run));
    for (const [key, run] of running) {
      if (run.to >= t - 1e-6) continue;
      running.delete(key);
      runs.push(run);
    }
    before = seen;
  }
  return { runs: [...runs, ...running.values()], crowd, swift };
}

/** The third highest of some speeds: a jump of one look is no way. */
const highestOf = (speeds) => speeds.sort((a, b) => b - a)[Math.min(2, speeds.length - 1)];

/** When the change began that moves it: what is written at an earlier or later second goes as fast. */
const beginOf = (film, { from, to }) =>
  Math.max(
    0,
    ...film.events
      .filter(({ t, d, kind }) => d && kind !== 'flow' && t < from + 2 / RATE && t + d > from)
      .map(({ t }) => (t < to ? t : 0)),
  );

/** The highest speed of what is called `key` in a node, looked at so many times a second from `begin` on. */
function speedFrom(film, { key, node, to }, begin) {
  const speeds = [];
  let before = new Map();
  for (let t = begin; t <= to + 1 / RATE; t += 1 / RATE) {
    const seen = seenAt(film, [node], t, before);
    const one = seen.get(key);
    if (one && before.has(key)) {
      const v = one.v ?? speedOf(before.get(key).box, one.box, 1 / RATE);
      speeds.push(Math.hypot(...v) * (one.near ?? 1));
    }
    before = seen;
  }
  return speeds.length > 2 ? highestOf(speeds) : null;
}

const PHASES = 4;

/**
 * The highest speed of a run, measured from its beginning. The looks at the whole film lie anywhere
 * in a short way and give up to a tenth more when it begins 0.02 s later: here the lowest counts
 * that they could give, so that a film which passed is not refused for a shift.
 */
function peakOf(film, run) {
  const begin = beginOf(film, run) || run.from;
  const all = Array.from({ length: PHASES }, (_, i) =>
    speedFrom(film, run, begin + i / RATE / PHASES),
  ).filter((speed) => speed !== null);
  return all.length ? Math.min(...all) : null;
}

const NEAR_LIMIT = 0.8; // from this share of the highest speed on it is measured from its beginning

function wayOf(film, run) {
  const { key, node, piece, from, to, far, speeds, words, flow } = run;
  const about = highestOf(speeds);
  const isNear = !flow && rush({ peak: about, words }) > NEAR_LIMIT;
  return {
    key,
    node,
    piece,
    t: from,
    d: to - from,
    far,
    peak: (isNear && peakOf(film, run)) || about,
    words,
    flow,
    carrier: !!node.def.carrier,
  };
}

/** What goes out of one part into another: both ends are known, so it needs no look. */
function flightsOf(film) {
  const between = (a, b, at, length) =>
    b[at] + (b[length] * b.k) / 2 - a[at] - (a[length] * a.k) / 2;
  return film.flights
    .filter(({ start, d, t }) => start && d && t > 0)
    .map(({ start, to, seat, t, d }) => {
      const end = film.at(t + d, () => ({ ...film.place(seat ?? to) }));
      const far = Math.hypot(between(start, end, 'x', 'w'), between(start, end, 'y', 'h'));
      return { node: to, t, d, far, peak: (far / d) * (film.flies ?? EASING_PEAK), words: true };
    });
}

const endOf = ({ t, d }) => t + d;

/** Adds a way to those of the single pieces: one that only rested for a moment goes on. */
function addPiece(pieces, way) {
  const before = pieces.findLast(({ key }) => key === way.key);
  if (!before || way.t >= endOf(before) + PIECE_JOIN_S) {
    pieces.push({ ...way });
    return;
  }
  before.far += way.far;
  before.d = endOf(way) - before.t;
  before.peak = Math.max(before.peak, way.peak);
}

/** Makes one way, which is one step, of the pieces of a drawing that go one on from the other. `pieces` keeps the way of each. */
function joined(ways) {
  const list = [];
  const lastOf = new Map();
  for (const way of ways) {
    const before = way.piece && lastOf.get(way.node);
    if (!before || !before.flow !== !way.flow || way.t >= endOf(before) + PIECE_JOIN_S) {
      if (way.piece) {
        lastOf.set(way.node, way);
        way.pieces = [{ ...way }];
      }
      list.push(way);
      continue;
    }
    addPiece(before.pieces, way);
    const more = endOf(way) - endOf(before);
    if (rush(way) > rush(before)) {
      const { piece, words, peak } = way;
      Object.assign(before, { piece, words, peak });
    }
    if (more <= 0) continue;
    before.far += way.far * Math.min(1, more / way.d);
    before.d += more;
  }
  return list;
}

/** What goes there, each thing for itself: the pieces of a drawing that are one step, or the thing. */
export const singly = (way) => way.pieces ?? [way];

/** How many different things are swift at one look. The same words sent to several are one thing. */
const countSwift = (runs) =>
  new Set(
    runs
      .filter((run) => run.far > FAR_PX)
      .map(({ node }) => (node.def.carrier && node.text) || node),
  ).size;

/**
 * Everything that goes from one place to another, kept with the film. What stands in something that moves goes with it and is not told of.
 * @returns {{ node, t, d, far, peak, words, carrier, flow, pieces }[]} pieces: the way of each piece of a drawing, see singly(); flow: what goes on by itself, which is no step and nobody has to watch to its end; with `crowd`, how many go different ways at each look, and `many`, how many of them are swift
 */
export const travels = oncePerFilm((film) => {
  const { runs, crowd, swift } = watch(film);
  const ways = [...runs.map((run) => wayOf(film, run)), ...flightsOf(film)]
    .filter((way) => way.far > SHORT_PX / (way.piece ? 3 : 1) && way.d > 0.06)
    .sort((a, b) => a.t - b.t || b.far - a.far);
  const far = joined(ways).filter((way) => way.far > SHORT_PX);
  return Object.assign(far, { crowd, many: swift.map(countSwift) });
});
