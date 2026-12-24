// Finds, once for the film, where the words of all pieces stand.

import { amount, isLive, mix, rig } from '../../part/index.js';
import { keepDigits, restMoments } from '../shared/readings.js';
import { curve } from './curve.js';
import { CURVE_LOOK_S, drawnRange, sharedStretches } from './curve-geometry.js';
import { HALF_HIGH, halfWidth, wordsBoxBeside } from './piece-words.js';
import { costOfSeat, hasFreeWords, lineOf, surroundings } from './seat-cost.js';

/** Shares of its line at which the words of a curve or a level may stand; the first is its end. */
const SHARES_OF_LINE = [1, 0.94, 0.88, 0.8, 0.72, 0.64, 0.56, 0.48, 0.4, 0.3, 0.2, 0.1, 0];
const WIDER_GAP_PX = 26;
/** A picture that lasts longer than this many looks weighs no more. */
const MOST_LOOKS = 25;
const SPELL_LOOK_S = 0.05;

const everSays = ({ tracks }) =>
  tracks.label.keys.length || tracks.label.first || tracks.show?.keys.length || tracks.show?.first;

const weightOf = (state) => Math.min(state.looks, MOST_LOOKS);

function sit(piece, { below, seat = 0, anchor, extraGap = 0 }) {
  Object.assign(piece, { below, seat, anchor, extraGap });
}

/**
 * What tells two states of the plot apart: its window, its pieces and how far its lines are drawn.
 */
const stateKey = (up, pieces, lines) =>
  [
    up.x0,
    up.x1,
    ...up.x,
    ...up.y,
    ...pieces.flatMap((piece) => {
      const [x, y] = piece.def.placeNow?.call(piece) ?? [0, 0];
      return [piece.id, x.toFixed(3), y?.toFixed(3)];
    }),
    ...lines.flatMap((line) => [line.lo.toFixed(0), line.hi.toFixed(0)]),
  ].join();

/**
 * Every state of the plot once, however long it lasts. It
 * also notes on each line which other lines lie on it.
 */
function statesOf(plot) {
  const { axes, film, setClock, pen, pieces, isThere } = plot;
  const times = restMoments(film);
  for (let t = 0.1; t < film.duration; t += 0.2) times.push(t);
  const states = [];
  let last = '';
  for (const t of times.sort((a, b) => a - b)) {
    setClock(t);
    if (!isThere(axes)) continue;
    const up = frameValues(axes, pen);
    const lines = pieces.filter((piece) => piece.def.isLine && isThere(piece));
    const drawn = lines.map((piece) => lineOf(piece, up));
    const key = stateKey(up, pieces.filter(isThere), drawn);
    if (key === last) {
      states.at(-1).looks++;
      continue;
    }
    last = key;
    states.push({ t, looks: 1 });
    noteOverlaps(drawn);
  }
  return states;
}

function noteOverlaps(lines) {
  lines.forEach((line, i) => {
    const { liesOver } = line.piece;
    for (const other of lines.slice(i + 1)) {
      if (!liesOver.includes(other.piece) && sharedStretches(line, other).length) {
        liesOver.push(other.piece);
      }
    }
  });
}

/** From where to where a curve is ever drawn, in units of x. */
function everDrawn({ axes, setClock, pen, states, isThere }, piece) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const { t } of states) {
    setClock(t);
    if (!isThere(piece)) continue;
    const [from, to] = drawnRange(piece.read(), frameValues(axes, pen), piece);
    lo = Math.min(lo, from);
    hi = Math.max(hi, to);
  }
  return [lo, hi];
}

/** Where the words of a piece may stand. `bias` says which seat is better when both are free. */
function seatsOf(plot, piece) {
  if (!hasFreeWords(piece)) {
    return Array.from({ length: 2 * (piece.def.wordSeats ?? 1) }, (_, i) => ({
      seat: i >> 1,
      below: i % 2 === 1,
      cost: 0,
      bias: i * 0.05,
    }));
  }
  const [lo, hi] = piece.def === curve.def ? everDrawn(plot, piece) : [0, 1];
  return SHARES_OF_LINE.flatMap((share) =>
    [0, WIDER_GAP_PX].flatMap((extraGap) =>
      [false, true].map((below) => ({
        anchor: hi > lo ? mix(lo, hi, share) : undefined,
        extraGap,
        below,
        cost: 0,
        bias: 0.5 * (1 - share) + (extraGap ? 0.12 : 0) + (below ? 0.05 : 0),
      })),
    ),
  );
}

/** Adds to every seat what it costs in each state of the plot, by how long the state lasts. */
function rateSeats(plot, piece, seats, done) {
  const { axes, setClock, pen, states, isThere } = plot;
  let total = 0;
  for (const state of states) {
    setClock(state.t);
    if (isThere(piece)) total += weightOf(state);
  }
  for (const state of states) {
    setClock(state.t);
    if (!isThere(piece)) continue;
    const up = frameValues(axes, pen);
    const s = piece.read();
    if (!amount(piece.def.words.call(piece, s, up)?.text)) continue;
    const share = weightOf(state) / (total || 1);
    const around = surroundings(plot, piece, up, done, state.t);
    for (const seat of seats) {
      sit(piece, seat);
      const words = piece.def.words.call(piece, s, up);
      const box = wordsBoxBeside(words, halfWidth(pen, words.text), HALF_HIGH, up, seat.below);
      seat.cost += costOfSeat(piece, seat, s, words, box, around) * share;
    }
  }
}

const priceOf = (seat) => seat.cost + seat.bias * 0.4;
const cheapest = (seats) =>
  seats.reduce((best, seat) => (priceOf(seat) < priceOf(best) - 1e-9 ? seat : best));

/** From when to when a line reaches as far as its words. */
function spellsOf({ axes, film, setClock, pen }, piece) {
  const spells = [];
  for (let t = 0; t < film.duration; t += SPELL_LOOK_S) {
    setClock(t);
    let reaches = false;
    if (film.presence(piece) > 0.002) {
      film.place(piece);
      const up = frameValues(axes, pen);
      const s = piece.read();
      const words = piece.def.words.call(piece, s, up);
      reaches = !words || piece.def.placeAlong.call(piece, s, up).hi >= words.px - 2;
    }
    const spell = spells.at(-1);
    const isOpen = spell?.until === Infinity;
    if (reaches && !isOpen) {
      spells.push({ t: t || -1, until: Infinity });
    } else if (!reaches && isOpen) {
      spell.until = t - SPELL_LOOK_S;
    }
  }
  return spells;
}

/** How far each curve that follows a value has come so far. */
function farthestValue(axes, film, setClock) {
  for (const piece of axes.ever) {
    const keeps =
      piece.def === curve.def &&
      isLive(piece.tracks.upTo.target()) &&
      piece.now.keep !== false &&
      piece.shown < film.duration;
    if (!keeps) continue;
    const list = new Float64Array(Math.ceil(film.duration / CURVE_LOOK_S) + 1);
    let far = -Infinity;
    piece.farthestSoFar = null;
    for (let i = 0; i < list.length; i++) {
      const t = i * CURVE_LOOK_S;
      if (t >= piece.shown) {
        setClock(t);
        const { upTo } = piece.read();
        if (Number.isFinite(upTo)) far = Math.max(far, upTo);
      }
      list[i] = far;
    }
    piece.farthestSoFar = list;
  }
}

export function placeWords(axes, film, setClock) {
  farthestValue(axes, film, setClock);
  const pieces = [...axes.ever];
  const lines = pieces.filter((piece) => piece.def.isLine);
  const speaking = pieces
    .filter((piece) => piece.def.words && everSays(piece))
    .sort((a, b) => hasFreeWords(a) - hasFreeWords(b));
  keepDigits(
    film,
    setClock,
    pieces.filter((piece) => piece.def.counts),
  );
  for (const line of lines) {
    line.liesOver = [];
    line.wordSpells = null;
  }
  if (!speaking.length && lines.length < 2) return;
  const isThere = (node) => film.presence(node) > 0.05;
  const plot = { axes, film, setClock, pen: film.pen(), pieces, isThere };
  plot.states = statesOf(plot);
  for (const piece of speaking) sit(piece, { below: false });
  const seats = new Map(speaking.map((piece) => [piece, seatsOf(plot, piece)]));
  speaking.forEach((piece, i) => {
    rateSeats(plot, piece, seats.get(piece), speaking.slice(0, i));
    sit(piece, cheapest(seats.get(piece)));
    if (hasFreeWords(piece)) piece.wordSpells = spellsOf(plot, piece);
  });
}

/** What the axes work out for the frame the clock stands at. */
export function frameValues(axes, pen) {
  const s = axes.read();
  const { w, h } = rig.film.place(axes);
  s.w = w;
  s.h = h;
  axes.def.live.call(axes, pen, s);
  return s;
}
