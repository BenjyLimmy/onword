// The largest movement of a film: what is worth a look in a strip of frames, as one frame does not show how it goes.
import { STAGE } from '../draw/index.js';
import { bare } from '../problems.js';
import { pieceCalled } from './drawing-repairs.js';
import { singly, travels } from './travels.js';
import { inPixels, travellerOf } from './wording.js';

const ROOM_S = 0.3; // before it sets out and after it is there
const STRIP_S = 4; // of what goes on by itself: more of it does not show more

const isFlight = ({ kind, t, d }) => kind === 'camera' && t > 0 && d > 0;

/** The px that the camera moves what is on the screen: half its width when it goes nearly three times nearer, and what it goes aside. */
function flownBy(film, { t, d }) {
  const [[x0, y0, z0], [x1, y1, z1]] = [t, t + d].map((time) =>
    film.at(time, () => film.camera.at(time)),
  );
  return (
    (Math.abs(Math.log(z1 / z0)) * STAGE.w) / 2 + Math.hypot(x1 - x0, y1 - y0) * Math.min(z0, z1)
  );
}

const flightOf = (film, event) => ({
  t: event.t,
  d: event.d,
  far: flownBy(film, event),
  what: event.goal ? `the camera goes to ${bare(event.goal, film)}` : 'the camera goes back',
});

function wayOf(film, way) {
  const d = way.flow ? Math.min(way.d, STRIP_S) : way.d;
  const far = (way.far * d) / way.d;
  const who = travellerOf(film, way);
  const what = way.piece ? `${pieceCalled(way.piece)} in ${who}` : who;
  return { t: way.t, d, far, what: `${what} goes ${inPixels(far)} px` };
}

/** @returns {{ what, from, to, d } | null} what: in words; from, to: the seconds to look at, with a little room */
export function largestMovement(film) {
  const ways = travels(film)
    .flatMap(singly)
    .filter(({ t }) => t > 0)
    .map((way) => wayOf(film, way));
  const flights = film.events.filter(isFlight).map((event) => flightOf(film, event));
  const [first] = [...flights, ...ways].sort((a, b) => b.far - a.far || b.d - a.d || a.t - b.t);
  if (!first) return null;
  const { t, d, what } = first;
  return { what, d, from: Math.max(0, t - ROOM_S), to: Math.min(film.duration, t + d + ROOM_S) };
}
