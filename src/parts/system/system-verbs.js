// What can be said of a system.

import { Node, problem, rig } from '../../part/index.js';
import { nothing, quote } from '../../problems.js';
import { fastest } from '../../stage/index.js';
import { endCalled } from './names.js';
import { parcel, ride, rideSeconds } from './parcel.js';
import { fill, place } from './place.js';
import { thingCalled } from './thing.js';
import { isWay, way as wayPart } from './way.js';

/** A line runs, and then what it writes is there. */
const RUN_S = 0.5;
const WRITE_S = 0.9;
/** A plate grows, and then the new place is in it. */
const GROW_S = 0.8;

export const systemVerbs = {
  run(name, x, { as, state } = {}) {
    const end = endCalled(this, name, ({ line }) => !!line);
    if (!end || x?.isNothing) return nothing;
    const { line } = end;
    if (!isAlive(end.thing)) return nothing;
    const ways = waysOf(this).filter(({ from }) => from.line === line);
    if (x !== undefined && !ways.length) {
      problem(
        `no way leads from ${quote(name)}, so ${quote(x)} has no place to go`,
        `give the system one: { ways: { ${quote(name)}: 'where it goes' } }`,
      );
      return nothing;
    }
    const { film } = rig;
    film.beat(0.4);
    const to = ways[0]?.to;
    const isWritten = x !== undefined && to.place?.tracks.name.first;
    this.journey(isWritten ? WRITE_S : RUN_S, (t, all) => {
      end.thing.change('ran', line.level + 1, { t, d: Math.min(RUN_S, all) });
      if (!isWritten) return;
      ways[0].change('lit', 1, { t: t + RUN_S / 2 });
      fill(to.place, x, { as, state, t: t + RUN_S });
      film.sound('write', t + RUN_S);
      ways[0].change('lit', 0, { t: t + all + RUN_S });
    });
    if (x === undefined || isWritten) return this;
    return carry(this, x, { ways: [ways[0]], source: null, end: to }, { as, state });
  },

  send(x, names, { as, state, copy } = {}) {
    if (x?.isNothing) return nothing;
    const ends = [names].flat().map((name) => endCalled(this, name));
    if (!ends.length || ends.includes(null)) return nothing;
    const takers = ends.length > 1 ? ends.slice(1) : ends;
    if (!takers.every((end) => isAlive(end.thing))) return nothing;
    rig.film.beat(0.4);
    const end = ends.at(-1);
    if (ends.length === 1) {
      const goal = goalOf(end);
      if (!goal) return nothing;
      fill(goal, x, { as, state });
      rig.film.sound('arrive', rig.film.t);
      return this;
    }
    const ways = ends.slice(1).map((next, i) => wayFrom(this, ends[i], next));
    if (ways.includes(null)) return nothing;
    const source = ends[0].place ?? holderOf(ends[0].thing, x);
    const taken = !copy && source?.now.content === String(x) ? source : null;
    return carry(this, x, { ways, source, taken, end }, { as, state });
  },

  add(name, { in: home, from, between, holds, runs, icon, as } = {}) {
    if (home !== undefined) return addPlace(this, name, { home, from, holds });
    const ends = [between ?? []].flat().map((one) => endCalled(this, one));
    if (ends.includes(null)) return nothing;
    if (ends.length !== 2) {
      problem(
        `${quote(name)} has no place in ${this.title}`,
        `write { in: 'the store that gets it' } or { between: ['from', 'to'] }`,
      );
      return nothing;
    }
    return addThing(this, name, ends, { holds, runs, icon, as });
  },

  reset() {
    const first = this.members.target(this.shown);
    Node.prototype.reset.call(this);
    for (const one of this.things.flatMap(({ places }) => places))
      one.change('there', one.tracks.there.first);
    return this.setKids(first);
  },
};

const waysOf = (system) => system.kids.filter(isWay);

/** What is dead does nothing and takes nothing. */
function isAlive(one) {
  if (one.now.state !== 'no') return true;
  problem(`${one.title} is dead`, `.at(${quote(one.text)}).reset() starts a fresh one`);
  return false;
}

/** Whether what is meant at the end of a way is what the author names: the same, or the one stands in the other. */
function isMeant(end, named) {
  if (end.thing !== named.thing) return false;
  if (end.line || named.line) return end.line === named.line || (!named.line && !named.place);
  return !end.place || !named.place || end.place === named.place;
}

function wayFrom(system, a, b) {
  const ways = waysOf(system).filter(({ from, to }) => isMeant(from, a) && isMeant(to, b));
  const exact = ways.find(({ from, to }) => from.place === a.place && to.place === b.place);
  const found = exact ?? ways[0];
  if (found) return found;
  problem(
    `no way leads from ${quote(a.name)} to ${quote(b.name)}`,
    `give the system one: { ways: { ${quote(a.name)}: ${quote(b.name)} } }`,
  );
  return null;
}

const seatsOf = ({ head, places }) => [head, ...places].filter(Boolean);
const holderOf = (one, x) => seatsOf(one).find(({ now }) => now.content === String(x)) ?? null;

/** Where what is sent stays: null, and the author is told, when there is no room. What is only a name takes it in: undefined. */
function goalOf({ name, thing: one, place: named }) {
  if (named) return named;
  if (one.head) return one.head;
  if (!one.places.length) return undefined;
  const free = one.places.filter(({ tracks }) => !tracks.name.first);
  const goal = free.find(({ now }) => now.content == null);
  if (goal) return goal;
  if (one.places.length === 1) return one.places[0];
  const names = one.places.map(({ tracks }) => tracks.name.first).filter(Boolean);
  if (free.length)
    problem(
      `${quote(name)} is full: it holds ${free.length}`,
      `give it more: holds: ${free.length + 1}`,
    );
  else
    problem(
      `${quote(name)} has more than one place`,
      `send it to one of ${names.map(quote).join(', ')}`,
    );
  return null;
}

/** Something goes these ways: it is in its old place, on its way or in its new place, never in two of them. */
function carry(system, x, { ways, source, taken, end }, { as, state }) {
  const { film } = rig;
  const goal = goalOf(end);
  if (goal === null) return nothing;
  const text = String(x);
  if (!film.onStage(system)) {
    if (taken) fill(taken, null);
    if (goal) fill(goal, text, { as, state });
    return system;
  }
  const colour = as ?? source?.now.as ?? null;
  const one = parcel(text, { as: colour, state });
  Object.assign(one, { system, maker: system, ways });
  // over a word that stays there it does not go: then it comes, or goes in, behind the edge
  one.source = taken ?? null;
  one.goal = goal?.now.content == null ? goal : null;
  one.ends = [ways[0].from.thing, end.thing];
  const { t: start, d: lasts } = system.journey(
    rideSeconds(one),
    (t, all) => {
      one.t = t;
      film.later(t - film.t, () => system.setKids([...system.kids, one]));
      ride(one, t, all);
    },
    quote(text),
    (t, all) => fastest(film, t, all, { on: [one] }),
  );
  const over = start + lasts;
  if (taken) fill(taken, null, { t: start, d: 0 });
  if (goal) fill(goal, text, { as: colour, state, t: over, d: 0 });
  film.later(over - film.t, () => system.unkid(one));
  film.sound('send', start);
  film.sound('arrive', over);
  return system;
}

function addPlace(system, name, { home, from, holds }) {
  const end = endCalled(system, home, ({ place: p, line }) => !p && !line);
  const source = from === undefined ? null : endCalled(system, from);
  if (!end || (from !== undefined && !source)) return nothing;
  const again = end.thing.places.find(({ tracks }) => tracks.name.first === name);
  if (again) {
    again.change('there', 1, { d: GROW_S });
    return again;
  }
  const one = place(name, { content: holds == null ? null : String(holds), there: 0 });
  one.thing = end.thing;
  one.maker = end.thing;
  end.thing.places.push(one);
  end.thing.setKids([...end.thing.kids, one]);
  one.change('there', 1, { d: GROW_S });
  if (!source) return one;
  const way = wayBetween(system, source, { thing: end.thing, place: one });
  // the plate reaches down to it by then
  rig.film.later(GROW_S / 2, () => system.setKids([...system.kids, way]));
  return one;
}

function addThing(system, name, [a, b], given) {
  const one = thingCalled(name, given);
  one.system = system;
  one.maker = system;
  const old = waysOf(system).find(({ from, to }) => isMeant(from, a) && isMeant(to, b));
  if (old) old.isReplaced = true;
  const { things } = system;
  const [i, j] = [a, b].map((end) => things.indexOf(end.thing));
  things.splice(Math.min(i, j) + 1, 0, one);
  const ways = [wayBetween(system, a, { thing: one }), wayBetween(system, { thing: one }, b)];
  system.setKids([...system.kids.filter((kid) => kid !== old), one, ...ways]);
  return one;
}

export function wayBetween(system, from, to) {
  const one = wayPart({});
  Object.assign(one, { system, maker: system, from, to });
  system.ways.push(one);
  return one;
}
