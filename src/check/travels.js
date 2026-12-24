// Everything that goes from one place to another, found by looking at the film many times a second.
import { inspect } from '../draw/index.js';
import { oncePerFilm } from './once.js';
import { parentAt } from './where.js';

/** Looks a second. */
export const RATE = 25;
/** A speed that can still be followed, in px a second: with words on it, and without. What is faster refuses the film. */
const FASTEST = { words: 1500, plain: 4000 };
const STANDS = 60; // px a second that are no travel yet
const SWIFT = 220; // px a second from which on it draws the eye: less is only making room
const SHORT_PX = 80; // a way that is none
const FAR_PX = 200; // a way that draws the eye
const PIECE_JOIN_S = 0.35; // the pieces of one drawing that go on so soon after each other are one way
const EASING_PEAK = 1.875; // how much faster than on average the middle of a way is

export const isTooFast = (way) => way.peak > (way.words ? FASTEST.words : FASTEST.plain);

/** How far both ends of a side went together: what only grows on one side goes nowhere. */
const shared = (a, b) => (a * b > 0 ? Math.sign(a) * Math.min(Math.abs(a), Math.abs(b)) : 0);

/** The speed at which a box [x0, y0, x1, y1] went to its next place, as [x, y] in px a second. */
const speedOf = (p, q) => [
  shared(q[0] - p[0], q[2] - p[2]) * RATE,
  shared(q[1] - p[1], q[3] - p[3]) * RATE,
];

/** The pieces of a drawing of the film's own, as [key, box][]: words by what they say, the rest by kind, colour and order. */
export function piecesOf(film, node, place) {
  const pen = film.pen();
  pen.start();
  try {
    node.def.draw.call(node, pen, { ...node.read(), w: place.w, h: place.h });
  } catch {
    return [];
  }
  const items = inspect(pen.finish()).filter((item) => item.alpha > 0.3);
  const lookOf = ({ kind, text, fill, stroke }) =>
    kind === 'text' ? `text ${text}` : `${kind} ${fill ?? ''} ${stroke ?? ''}`;
  const alike = new Map();
  for (const item of items) alike.set(lookOf(item), (alike.get(lookOf(item)) ?? 0) + 1);
  const count = new Map();
  const { x, y, k } = place;
  return items.map((item) => {
    const look = `${lookOf(item)} ${alike.get(lookOf(item))}`;
    count.set(look, (count.get(look) ?? 0) + 1);
    const box = [x + item.x0 * k, y + item.y0 * k, x + item.x1 * k, y + item.y1 * k];
    return [`${node.id} ${look} ${count.get(look)}`, box];
  });
}

/** Where a node is on the stage, or null when it is not seen there. */
function placeSeen(film, node, t) {
  if (node.homes[0].t > t || film.presence(node) < 0.3) return null;
  if (node.def.layout && !node.framedAt(t)) return null;
  const place = film.place(node);
  const { x, y, w, h, k } = place;
  const isOnStage = x <= 1920 && y <= 1080 && x + w * k >= 0 && y + h * k >= 0;
  return k && isOnStage ? place : null;
}

/** What is seen at one look: key -> { node, piece, box }. A key is a node, or the name of a piece of a drawing. */
function seenAt(film, nodes, t) {
  const seen = new Map();
  film.at(t, () => {
    for (const node of nodes) {
      const place = placeSeen(film, node, t);
      if (!place) continue;
      const { x, y, w, h, k } = place;
      seen.set(node, { node, piece: false, box: [x, y, x + w * k, y + h * k] });
      const isChanging = node.changes?.some(([from, to]) => from <= t && to >= t - 1 / RATE);
      if (node.def.name === 'custom' && isChanging) {
        for (const [key, own] of piecesOf(film, node, place)) {
          seen.set(key, { node, piece: true, box: own });
        }
      }
    }
  });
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
  for (const [key, { node, piece, box }] of seen) {
    if (!before.has(key)) continue;
    const v = speedOf(before.get(key).box, box);
    const speed = Math.hypot(...v);
    if (speed > STANDS) moving.set(key, { node, piece, v, speed });
  }
  // one after the other: what is taken along itself takes nothing along
  for (const [key, one] of moving) if (isTakenAlong(moving, one, t)) moving.delete(key);
  return moving;
}

/** What goes different ways at one look: the pieces of one drawing are one thing, and so is what goes side by side. */
function differentWays(moving) {
  const ways = [];
  for (const one of moving.values()) {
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
      homes.length && !nodes && !def.overlay && !def.attach && def.name !== 'place',
  );
  const runs = [];
  const running = new Map();
  const crowd = [];
  const swift = [];
  let before = new Map();
  for (let i = 0; i <= film.duration * RATE + 1; i++) {
    const t = i / RATE;
    const seen = seenAt(film, nodes, t);
    const moving = movingAt(seen, before, t);
    for (const [key, one] of moving) {
      const { node, piece, speed } = one;
      const words = !piece || key.includes(' text ');
      const run = running.get(key) ?? {
        node,
        piece,
        words,
        from: t - 1 / RATE,
        far: 0,
        speeds: [],
      };
      run.far += speed / RATE;
      run.speeds.push(speed);
      run.to = t;
      running.set(key, run);
      one.run = run;
    }
    const ways = differentWays(moving);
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

function wayOf({ node, piece, from, to, far, speeds, words }) {
  const highest = speeds.sort((a, b) => b - a);
  return {
    node,
    piece,
    t: from,
    d: to - from,
    far,
    peak: highest[Math.min(2, highest.length - 1)], // the third highest: a jump of one look is no way
    words,
    carrier: !!node.def.carrier,
  };
}

/** What goes out of one part into another: both ends are known, so it needs no look. */
function flightsOf(film) {
  const between = (a, b, at, length) =>
    b[at] + (b[length] * b.k) / 2 - a[at] - (a[length] * a.k) / 2;
  return film.flights
    .filter(({ start, d, t }) => start && d && t > 0)
    .map(({ start, to, t, d }) => {
      const end = film.at(t + d, () => ({ ...film.place(to) }));
      const far = Math.hypot(between(start, end, 'x', 'w'), between(start, end, 'y', 'h'));
      return { node: to, t, d, far, peak: (far / d) * (film.flies ?? EASING_PEAK), words: true };
    });
}

/** Makes one way of the pieces of a drawing that go one on from the other. */
function joined(ways) {
  const list = [];
  const lastOf = new Map();
  for (const way of ways) {
    const before = way.piece && lastOf.get(way.node);
    if (!before || way.t >= before.t + before.d + PIECE_JOIN_S) {
      if (way.piece) lastOf.set(way.node, way);
      list.push(way);
      continue;
    }
    const more = way.t + way.d - before.t - before.d;
    before.words ||= way.words;
    if (more <= 0) continue;
    before.far += way.far * Math.min(1, more / way.d);
    before.d += more;
    before.peak = Math.max(before.peak, way.peak);
  }
  return list;
}

/** How many different things are swift at one look. The same words sent to several are one thing. */
const countSwift = (runs) =>
  new Set(
    runs
      .filter((run) => run.far > FAR_PX)
      .map(({ node }) => (node.def.carrier && node.text) || node),
  ).size;

/**
 * Everything that goes from one place to another, kept with the film. What stands in something that moves goes with it and is not told of.
 * @returns {{ node, t, d, far, peak, words, carrier }[]} with `crowd`, how many go different ways at each look, and `many`, how many of them are swift
 */
export const travels = oncePerFilm((film) => {
  const { runs, crowd, swift } = watch(film);
  const ways = [...runs.map(wayOf), ...flightsOf(film)]
    .filter((way) => way.far > SHORT_PX / (way.piece ? 3 : 1) && way.d > 0.06)
    .sort((a, b) => a.t - b.t || b.far - a.far);
  const far = joined(ways).filter((way) => way.far > SHORT_PX);
  return Object.assign(far, { crowd, many: swift.map(countSwift) });
});
