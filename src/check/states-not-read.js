// A state that a drawing was given and never reads: an option that was taken out of it, or that it knows by another name. The drawing then looks as if nothing had been said.
import { called, lineOf, quote } from '../problems.js';

/** With such a value nothing is so yet: it may stand there for a case that does not come. */
const NOTHING = [0, false, null, undefined, ''];
const JUST_S = 0.02;
const STEP_S = 0.02; // moments that are so close to each other are one

/** In the middle of each picture, and in the middle of each change and when it is over. */
function momentsOf({ pictures, events, duration }) {
  const inPictures = pictures.map(({ t }, i) => (t + (pictures[i + 1]?.t ?? duration)) / 2);
  const inEvents = events.flatMap(({ t, d }) => [t + d / 2, t + d + JUST_S]);
  const steps = new Set([...inPictures, ...inEvents].map((t) => Math.round(t / STEP_S)));
  return [...steps].map((step) => step * STEP_S).filter((t) => t >= 0 && t < duration);
}

/** The states that say something from the start on and never change: one that changes for nothing is told by itself. */
function saidOnce({ def, tracks }, changed) {
  return def.states.filter((name) => {
    const first = tracks[name].target(Number.NEGATIVE_INFINITY);
    const isFollowed = typeof first === 'function' || first?.isValue;
    const isElsewhere = changed.has(tracks[name]) || name in (def.ends ?? {});
    return !isElsewhere && !isFollowed && !NOTHING.includes(first);
  });
}

/** Of a drawing that a film makes several times, one way or another, a state counts where any of them reads it. */
const keyOf = ({ def }, name) => `${name} ${def.drawnBy}`;

/** One note for each drawing, with all of them. */
export function statesNotRead(film) {
  if (film.broken) return [];
  const changed = new Set(film.trackChanges.map(({ track }) => track));
  const all = film.nodes
    .filter(({ def, homes }) => def.name === 'custom' && homes.length)
    .map((node) => ({ node, said: saidOnce(node, changed) }));
  for (const { node } of all) node.unread = new Set(node.def.states);
  const isMissing = ({ node, said }) => said.some((name) => node.unread.has(name));
  for (const t of momentsOf(film)) {
    if (!all.some(isMissing)) break;
    film.frame(t);
  }
  const read = new Set(
    all.flatMap(({ node }) =>
      node.def.states.filter((name) => !node.unread.has(name)).map((name) => keyOf(node, name)),
    ),
  );
  for (const { node } of all) delete node.unread;
  return all.flatMap(({ node, said }) => {
    const names = said.filter((name) => !read.has(keyOf(node, name)));
    if (!names.length) return [];
    const given = names.map((name) => `${name}: ${quote(node.tracks[name].target())}`).join(', ');
    const them = names.length > 1 ? 'them' : 'it';
    const text = `${called(node, film)} was given { ${given} }, and draw(pen, s) never reads ${them}: is that the name which the drawing has for it? Else take ${them} out`;
    return [{ line: lineOf(node.site), t: node.homes[0].t, text }];
  });
}
