// When things come on stage: at the start, at a cue, or between two lines.
import { isPointing } from './changes.js';
import { oncePerFilm } from './once.js';
import { inSorts, thingsIn } from './things.js';
import { hadPlaceIn, parentAt } from './where.js';

const ON_STAGE = 0.5;
const SOON_S = 0.02;

/** Whether it stands on the stage by itself: not a line, a caption, a message, or a piece of a part. */
function isOnStage(film, node, t) {
  const { def, nodes, homes } = node;
  if (nodes || def.carrier || def.overlay || def.attach) return false;
  if (!homes.length || homes[0].t > t || film.presence(node) <= ON_STAGE) return false;
  const up = parentAt(node, t);
  return !up || !!up.def.layout;
}

/** A cue, or the line after which something is written. */
const momentOf = (film, { cue, t }) =>
  cue ?? film.lines.findLastIndex((line) => line.end <= t + SOON_S);

/** Every moment that changes something, in the order of time: { cue, from, t }, t: when all of it is over. */
function changingMoments(film) {
  const moments = new Map([['start', { key: 'start', cue: null, from: 0, t: SOON_S }]]);
  for (const event of film.events) {
    const end = event.t + event.d + SOON_S;
    if (isPointing(event) || end <= SOON_S * 2) continue;
    const key = momentOf(film, event);
    const moment = moments.get(key) ?? { key, cue: event.cue ?? null, from: event.t, t: 0 };
    moment.from = Math.min(moment.from, event.t);
    moment.t = Math.max(moment.t, end);
    moments.set(key, moment);
  }
  return [...moments.values()].sort((a, b) => a.from - b.from);
}

/** What comes by a cue of its own comes there, though another change is still under way. */
function belongsTo(film, enters, node, { key, t }) {
  const own = enters.find((e) => e.t <= t && hadPlaceIn(node, e.node, t));
  return !own || momentOf(film, own) === key;
}

/** Whether it is made of things that were there: the viewer sees where it comes from. */
const comesOutOf = (film, node, { from, t }) =>
  film.flights.some((flight) => flight.to === node && flight.t >= from - SOON_S && flight.t <= t);

/** What a viewer knows a thing by: one made anew with the same name is no new one. */
const knownBy = ({ kind, icon, names }) => (names.length ? `${kind}|${icon}|${names[0]}` : null);

/** The new things on the stage at this moment, equal ones as one. A name that comes beside a thing without one is about it. */
function newThings(film, moment, fresh) {
  const { t } = moment;
  const outer = [...fresh].filter(
    (node) => ![...fresh].some((other) => other !== node && hadPlaceIn(node, other, t)),
  );
  const all = film.at(t, () =>
    outer.flatMap((node) => thingsIn(film, node, t, (one) => fresh.has(one))),
  );
  const words = all.filter(({ kind }) => kind === 'text').flatMap(({ texts }) => texts);
  return all
    .filter(({ kind }) => kind !== 'text')
    .map((thing) => (thing.names.length ? thing : { ...thing, texts: [...thing.texts, ...words] }));
}

/** @returns {{ cue, from, t, isStart: boolean, things: object[] }[]} the moments at which something is seen for the first time, and what: see things.js */
export const entrances = oncePerFilm((film) => {
  const enters = film.events.filter((e) => e.kind === 'enter' && e.t + e.d > 0);
  const seen = new Set();
  const known = new Set();
  const list = [];
  for (const moment of changingMoments(film)) {
    const { key, cue, from, t } = moment;
    const now = film.at(t, () => film.nodes.filter((node) => isOnStage(film, node, t)));
    const fresh = new Set(
      now.filter((node) => !seen.has(node) && belongsTo(film, enters, node, moment)),
    );
    for (const node of fresh) seen.add(node);
    const all = fresh.size ? newThings(film, moment, fresh) : [];
    const things = inSorts(
      all.filter(
        (thing) =>
          !known.has(knownBy(thing)) && !thing.nodes.some((node) => comesOutOf(film, node, moment)),
      ),
    );
    for (const thing of all) if (thing.names.length) known.add(knownBy(thing));
    if (things.length) list.push({ cue, from, t, isStart: key === 'start', things });
  }
  return list;
});
