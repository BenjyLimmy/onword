// Writes down the places of a picture, and of all that changes later in what stands there.
import { current, inPicture, scaleOf } from './current.js';
import { homeAt, placeBeside, placeInsideAt, placeOwnKids, placePhase } from './place.js';

export function setPlaces(list, sizes, k) {
  const changes = changesAfter(list);
  list.forEach((phase, i) => {
    current.phase = phase;
    placePhase(phase, sizes[i], scaleOf(phase, k), (node) => changes.enlist(node));
  });
  const { events } = changes;
  events.sort((a, b) => a.t - b.t);
  for (let i = 0; i < events.length; i++) {
    const { t, node } = events[i];
    const { length } = events;
    const join = (x) => changes.enlist(x, t);
    current.phase = list.findLast((phase) => phase.t <= t);
    const at = homeAt(node, t)?.slot.target(t);
    if (node.def.rect) placeOwnKids(node, t, join);
    else if (at) placeInsideAt(node, at[2], at[3], t, join);
    // a node that came into a graph has changes of its own
    if (events.length > length) events.push(...events.splice(i + 1).sort((a, b) => a.t - b.t));
  }
  for (const node of changes.inside) placeHeldLater(node, list);
}

/**
 * Collects what changes later in the things that stand in a picture: `events`, each once, and none
 * at the start of a phase.
 */
function changesAfter(list) {
  const inside = new Set();
  const events = [];
  const starts = new Set(list.map((phase) => phase.t));
  const known = new Set();
  const note = (times, node, since) => {
    for (const t of times) {
      const key = `${t}|${node.id}`;
      if (!(t > since) || !inPicture(t) || starts.has(t) || known.has(key)) continue;
      known.add(key);
      events.push({ t, node });
    }
  };

  const enlist = (node, since = -Infinity) => {
    if (inside.has(node)) return;
    inside.add(node);
    if (!node.def.layout) note(node.touched, node, since);
    // a piece that says itself where it is, and holds something from here on
    for (const kid of node.ever)
      if (kid.def.rect && kid.def.arrange) note(changesIn(kid), kid, since);
  };
  return { inside, events, enlist };
}

/**
 * What a layout holds at its side comes and goes without moving anyone; and what is held gets the
 * room its words need when they change.
 */
function placeHeldLater(node, list) {
  const words = [...node.ever].flatMap((node) => (node.held ? [...node.touched] : []));
  for (const t of new Set([...(node.def.layout ? node.touched : []), ...words])) {
    if (!inPicture(t) || list.some((phase) => phase.t === t)) continue;
    const at = homeAt(node, t)?.slot.target(t);
    const held = node.extras.target(t);
    if (!at || !held.length) continue;
    current.phase = list.findLast((phase) => phase.t <= t);
    placeBeside(node, held, at[2], at[3], t);
  }
}

/** The moments at which something changes in a part or anywhere in what it holds. */
const changesIn = (node) => [...node.touched, ...[...node.ever].flatMap(changesIn)];
