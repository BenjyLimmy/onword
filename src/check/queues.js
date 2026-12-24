// Traffic that a viewer does not see as it is meant: a line of those that wait which is longer than
// the link it stands on, and a flow to a part that is ended.
import { fatesOn } from '../parts/link/fates.js';
import { placesOn } from '../parts/link/traffic-road.js';
import { bare } from '../problems.js';

const LOOK_S = 0.5;
/** In a shorter time a flow may have sent nothing yet. */
const LONG_ENOUGH_S = 2;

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

/** Nobody goes on sending to what is ended: of a flow that begins there nothing is seen. */
export function flowsToNobody(film) {
  for (const link of film.overlays.filter((x) => x.traffic)) {
    const [goal] = link.ends.slice(-1);
    for (const flow of link.flows ?? []) {
      const until = Math.min(flow.until, film.duration);
      const isSeen = () => fatesOn(link).some(({ from }) => from >= flow.t && from < until);
      if (!flow.rate || until - flow.t < LONG_ENOUGH_S || isSeen()) continue;
      const name = bare(goal, film, flow.t);
      film.problem(
        `nothing goes on the line from ${bare(link.ends[0], film, flow.t)} to ${name} from ${flow.t.toFixed(1)} s on: ${name} is ended`,
        'who still tries is refused there: .flow(2, { refused: true }); or bring it back first, with .reset() or .set({ state: null })',
        flow.cue?.source ?? link.site,
        `nobody ${link.id}`,
      );
    }
  }
}
