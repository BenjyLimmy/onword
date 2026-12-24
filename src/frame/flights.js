// A thing on its way into something else.
import { clamp, clock, mix, setClock, smooth, travel } from '../time/index.js';
import { NOWHERE } from './homes.js';

const middle = (r) => [r.x + (r.w * r.k) / 2, r.y + (r.h * r.k) / 2];

export function flights(view) {
  function drawFlight(flight) {
    const p = clamp((clock.t - flight.t) / flight.d);
    if (p <= 0 || p >= 1) return;
    const a = flight.start;
    const b = view.place(flight.to);
    const e = flight.dir ? 1 - (1 - p) ** 2.2 : travel(p);
    const fitting = Math.min(1, (b.w * b.k) / (a.w * a.k), (b.h * b.k) / (a.h * a.k)) * a.k;
    const k = mix(a.k, fitting, e);
    const [x, y] = flight.dir
      ? bend(middle(a), middle(b), flight.dir, e)
      : between(middle(a), middle(b), e);
    const at = { x: x - (a.w * k) / 2, y: y - (a.h * k) / 2, w: a.w, h: a.h, k };
    const left = 1 - smooth(clamp((p - 0.86) / 0.14)); // it is there before it turns into the other
    view.pen.group({ alpha: left }, () => view.drawAs(flight.from, at));
  }

  return { drawFlight };
}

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

export function startFlights(film, { place }) {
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
  }
}
