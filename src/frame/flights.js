// A thing on its way into something else.
import { clamp, clock, mix, setClock, smooth, travel } from '../time/index.js';
import { NOWHERE } from './homes.js';

const middle = (r) => [r.x + (r.w * r.k) / 2, r.y + (r.h * r.k) / 2];

export function flights(view) {
  function drawFlight(flight) {
    const p = clamp((clock.t - flight.t) / flight.d);
    if (p <= 0 || clock.t >= flight.t + flight.d + (flight.stays ?? 0)) return;
    const a = flight.start;
    const b = view.place(flight.seat ?? flight.to);
    if (flight.letters) {
      drawLetters(flight, a, b, travel(p));
      return;
    }
    if (flight.stroke) drawStroke(flight, a, b, p);
    if (p >= 1 || flight.stroke) return;
    const e = flight.dir ? 1 - (1 - p) ** 2.2 : travel(p);
    const k = mix(a.k, fitting(a, b), e);
    const [x, y] = flight.dir
      ? bend(middle(a), middle(b), flight.dir, e)
      : between(middle(a), middle(b), e);
    const at = { x: x - (a.w * k) / 2, y: y - (a.h * k) / 2, w: a.w, h: a.h, k };
    view.pen.group({ alpha: leftAt(p) }, () => view.drawAs(flight.from, at));
  }

  /** A measured height goes there and becomes the height that is drawn there. */
  function drawStroke({ stroke, landed }, a, b, p) {
    const from = endsOnStage(stroke, a);
    const to = landed
      ? endsOnStage(landed, b)
      : from.map((v, i) => v + middle(b)[i % 2] - middle(a)[i % 2]);
    const [x0, y0, x1, y1] = from.map((v, i) => mix(v, to[i], travel(p)));
    const width = stroke.style.width * mix(a.k, b.k, p);
    view.pen.group({ alpha: leftAt(p) }, () =>
      view.pen.line(x0, y0, x1, y1, { ...stroke.style, width }),
    );
  }

  /** Words go by themselves, without what they stood in, and get the size and face they have there. */
  function drawLetters({ letters, landed }, a, b, p) {
    if (p >= 1 && !landed) return;
    const from = [a.x + letters.x * a.k, a.y + (a.h * a.k) / 2];
    const to = landed ? [b.x + landed.x * b.k, b.y + (b.h * b.k) / 2] : middle(b);
    const end = landed ? (b.k * landed.style.size) / letters.style.size : fitting(a, b);
    const [x, y] = between(from, to, p);
    const { style } = p < 1 ? letters : landed;
    const k = p < 1 ? mix(a.k, end, p) : b.k;
    const fill = landed ? [letters.fill, landed.fill, p] : letters.fill;
    const halo = p > 0.08 && p < 0.92 ? 'ground' : undefined; // over other words it stays readable
    view.pen.group({ x, y, scale: k, alpha: landed ? 1 : leftAt(p) }, () =>
      view.pen.text([[letters.text, fill]], 0, 0, { ...style, align: 'center', halo }),
    );
  }

  return { drawFlight };
}

/** The scale at which one thing fits into the place of another. */
const fitting = (a, b) => Math.min(1, (b.w * b.k) / (a.w * a.k), (b.h * b.k) / (a.h * a.k)) * a.k;

/** The ends of a stroke, given in px of its own place, on the stage. */
const endsOnStage = ({ ends }, at) => ends.map((v, i) => (i % 2 ? at.y : at.x) + v * at.k);

/** It is there before it turns into the other. */
const leftAt = (p) => 1 - smooth(clamp((p - 0.86) / 0.14));

const between = (from, to, p) => [mix(from[0], to[0], p), mix(from[1], to[1], p)];

/**
 * It came along a line in this direction: it goes on from there in a bend, and into its place
 * square.
 */
function bend(from, to, dir, p) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const deep = Math.abs(dx * dir[0] + dy * dir[1]);
  const aside = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]) > deep;
  // a long way aside: along the edge first, over nothing that stands there
  const [near, far] = aside ? [0.1, 0.96] : [0.3, 0.75];
  const u = 1 - p;
  return [0, 1].map((i) => {
    const leave = from[i] + dir[i] * deep * near;
    const reach = to[i] - dir[i] * deep * far;
    return u ** 3 * from[i] + 3 * u * u * p * leave + 3 * u * p * p * reach + p ** 3 * to[i];
  });
}

export function startFlights(film, view) {
  const { place } = view;
  for (const flight of film.flights) {
    setClock(flight.t - 0.001);
    flight.start = place(flight.from);
    if (flight.start === NOWHERE) flight.start = null;
    else if (flight.from.handed) {
      setClock(flight.t - 0.03);
      const before = place(flight.from);
      const [dx, dy] = [flight.start.x - before.x, flight.start.y - before.y];
      if (Math.hypot(dx, dy) > 0.5)
        flight.dir = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
    }
    if (flight.start && flight.seat !== undefined) findLetters(flight, view);
  }
}

/**
 * The letters of words that fly, or the stroke that does, as they are drawn where they come from and
 * where they go.
 */
function findLetters(flight, view) {
  const ask = (node, what, t) => askAt(view, node, what, t);
  const { from, to, seat, t, d, stays } = flight;
  if (!seat && !from.def.drawnByWhole && !from.def.pointsOnly) return;
  const what = from.def.stroke ? 'stroke' : 'letters';
  flight[what] = ask(from, what, t - 0.001);
  const end = from.def.stroke ? to : seat;
  flight.landed = flight[what] && end && ask(end, what, t + d + stays);
  if (flight.letters)
    for (const words of [flight.letters, flight.landed]) giveOwnColour(words, view.film.tints);
}

/** What a thing says of its `letters`, or of its `stroke`, at t. */
export function askAt(view, node, what, t) {
  setClock(t);
  const { parent } = node.homes.at(-1);
  return node.def[what]?.call(node, view.pen, view.live(node), parent && view.live(parent));
}

/** Words that the film gave a colour have it on their way too. */
function giveOwnColour(words, tints) {
  if (words?.fill === 'ink' && tints.has(words.text)) words.fill = `${tints.get(words.text)}.ink`;
}
