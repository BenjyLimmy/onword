// The longest movement of a film: what is worth a look in a strip of frames, as one frame does not show how it goes.
import { bare, called } from '../problems.js';
import { travels } from './travels.js';

const ROOM_S = 0.3; // before it sets out and after it is there

const isFlight = ({ kind, t, d }) => kind === 'camera' && t > 0 && d > 0;

const flightOf = (film, { t, d, goal }) => ({
  t,
  d,
  what: goal ? `the camera goes to ${bare(goal, film)}` : 'the camera goes back',
});

/** @returns {{ what, from, to, d } | null} what: in words; from, to: the seconds to look at, with a little room */
export function longestMovement(film) {
  const flights = film.events.filter(isFlight).map((event) => flightOf(film, event));
  const ways = travels(film)
    .filter(({ t }) => t > 0)
    .map(({ node, t, d }) => ({ t, d, what: `${called(node, film)} is on its way` }));
  const [first] = [...flights, ...ways].sort((a, b) => b.d - a.d || a.t - b.t);
  if (!first) return null;
  const { t, d, what } = first;
  return { what, d, from: Math.max(0, t - ROOM_S), to: Math.min(film.duration, t + d + ROOM_S) };
}
