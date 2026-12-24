// A line of those that wait which is longer than the link it stands on.
import { placesOn } from '../parts/link/traffic.js';
import { bare } from '../problems.js';

const LOOK_S = 0.5;

/** When most wait on a link: { t, waiting }. */
function longestOn(film, link) {
  let longest = { t: 0, waiting: 0 };
  for (let t = 0; t < film.duration; t += LOOK_S) {
    const waiting = film.at(t, () => (film.presence(link) > 0.5 ? link.waiting : 0));
    if (waiting > longest.waiting) longest = { t, waiting };
  }
  return longest;
}

export function queuesTooLong(film) {
  for (const link of film.overlays.filter((x) => x.traffic)) {
    const { t, waiting } = longestOn(film, link);
    if (!waiting) continue;
    film.drawn(t);
    const places = placesOn(link); // its ways as they are in that frame
    if (waiting <= places) continue;
    film.problem(
      `${waiting} wait on the line from ${bare(link.ends[0], film, t)} to ${bare(link.ends.at(-1), film, t)} at ${t.toFixed(1)} s, and it has room for ${places}`,
      'let fewer come, or more be taken: .flow(rate, { served }); or let one mark stand for several, and say it',
      link.flowing.cue?.source ?? link.site,
      `queue ${link.id}`,
    );
  }
}
