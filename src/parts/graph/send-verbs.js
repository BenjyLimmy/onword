// Verbs with something that goes along the lines.

import { problem, rig } from '../../part/index.js';
import { nothing } from '../../problems.js';
import {
  chipWidth,
  LEG_S,
  LOCKED_PX,
  makeMessage,
  registerTravel,
  rideLegs,
  rideSeconds,
} from '../shared/message.js';
import { CHIP } from '../shared/way-words.js';
import { isEdge, wayNow } from './edge.js';
import { neededNode } from './lookup.js';
import { node } from './node.js';
import { edgeBetween } from './structure-verbs.js';

/** The room a part takes that is sent. */
const LOAD_PX = { w: 260, h: 170 };

export const sendVerbs = {
  walk(keys, each, { as } = {}) {
    const nodes = keys.map((key) => neededNode(this, key)).filter(Boolean);
    const been = [];
    for (const kid of this.kids) {
      if (isEdge(kid) && kid.now.walked) kid.set({ walked: 0 });
      if (!isEdge(kid) && kid.now.visited) kid.set({ visited: 0 });
    }
    if (!nodes.length) return this;
    return this.visit(nodes, (n, i) => {
      const e =
        been.map((from) => edgeBetween(this, from, n)).findLast(Boolean) ??
        (been.length ? edgeBetween(this, n, been.at(-1)) : null);
      e?.set({ walked: 1 });
      if (as) e?.as(as);
      if (as) n.as(as);
      else if (n.def === node.def) n.set({ visited: 1 });
      been.push(n);
      each?.(n, i);
    });
  },
  send(x, path, { as, locked } = {}) {
    const { film } = rig;
    if (x?.isNothing) return nothing;
    if (!Array.isArray(path)) {
      problem('send() needs the way', "write .send('GET /', ['browser', 'api'])");
      return nothing;
    }
    const isSeveral = Array.isArray(path[0]);
    const routes = (isSeveral ? path : [path]).map((names) => this.route(names));
    if (routes.some((legs) => !legs)) return nothing;
    film.beat(0.4);
    const begin = Math.max(film.t, this.readyAt);
    const rides = routes.map((legs) => {
      const ride = makeRide(this, x, legs, { as, locked });
      noteCargo(legs, cargoSize(x, ride.isPart, locked), begin);
      return ride;
    });
    const messages = rides.map((ride) => ride.m);
    this.setKids([...this.kids, ...messages]);
    for (const m of messages) {
      m.ready = begin;
      m.change('go', 0, { t: begin, d: 0 });
    }
    const longest = Math.max(...rides.map((ride) => ride.legs));
    const setOut = (t, d) => {
      for (const { m, end, legs } of rides) {
        const own = (d * rideSeconds(legs, LEG_S)) / rideSeconds(longest, LEG_S);
        rideLegs(m, 0, end, t, own, LEG_S);
      }
    };
    registerTravel(this, messages, LEG_S, setOut, longest);
    const isKept = rides.some((ride) => ride.isPart && !ride.isLost);
    film.later(isKept ? 0.8 : 0, () =>
      this.setKids(this.kids.filter((kid) => !messages.includes(kid))),
    );
    film.sound('send', film.t);
    const sent = rides.map(({ m, isPart }) => (isPart ? (m.kids[0] ?? x) : m));
    return isSeveral ? sent : sent[0];
  },
  /** The lines from name to name; where two are not joined, the shortest way that is not cut. */
  route(path) {
    const nodes = path.map((key) => neededNode(this, key));
    if (nodes.includes(null)) return null;
    const legs = [];
    for (let i = 1; i < nodes.length; i++) {
      const [a, b] = [nodes[i - 1], nodes[i]];
      const forth = edgeBetween(this, a, b);
      const e = forth ?? edgeBetween(this, b, a);
      const way = e ? [{ e, back: !forth }] : shortestWay(this.kids.filter(isEdge), a, b);
      if (!way) {
        problem(`there is no way from ${a.title} to ${b.title}`, 'connect them first');
        return null;
      }
      legs.push(...way);
    }
    if (!legs.length) {
      problem('send() needs two names or more', "write .send('GET /', ['browser', 'api'])");
      return null;
    }
    return legs;
  },
};

const isBroken = (e) => e.now.broken > 0.5;

/** The legs { e, back } from a to b over as few lines as there are, none of them cut; null when there is no way. */
function shortestWay(edges, a, b) {
  const reached = new Map([[a, null]]);
  const queue = [a];
  const whole = edges.filter((e) => !isBroken(e));
  for (const from of queue)
    for (const e of whole)
      for (const back of [false, true]) {
        const [start, end] = back ? e.ends.toReversed() : e.ends;
        if (start !== from || reached.has(end)) continue;
        reached.set(end, { e, back, from });
        queue.push(end);
      }
  if (!reached.has(b)) return null;
  const legs = [];
  for (let leg = reached.get(b); leg; leg = reached.get(leg.from)) legs.unshift(leg);
  return legs;
}

/** A message on its way over these legs. At a line that is cut it gets lost: it goes from inside the one node into the gap. */
function makeRide(graph, x, legs, options) {
  const { m, isPart } = makeMessage(graph, x, options);
  const cut = legs.findIndex(({ e }) => isBroken(e));
  const isLost = cut >= 0;
  m.legs = (up) =>
    legs.map(({ e, back }) => {
      const way = wayNow(e, up);
      return back ? [...way].reverse() : way;
    });
  const [first] = legs;
  m.stops = [first.e.ends[first.back ? 1 : 0], ...legs.map(({ e, back }) => e.ends[back ? 0 : 1])];
  if (isLost) Object.defineProperty(m, 'lost', { get: () => Math.floor(m.read().go / 2) === cut });
  return {
    m,
    isPart,
    isLost,
    end: isLost ? 2 * cut + 0.35 : 2 * legs.length - 1,
    legs: isLost ? cut + 1 : legs.length,
  };
}

function cargoSize(x, isPart, locked) {
  if (isPart) return LOAD_PX;
  return { w: locked ? LOCKED_PX : chipWidth(rig.film.pen(), String(x)), h: CHIP };
}

/** The lines are told what they carry, so that there is room for it. */
function noteCargo(legs, { w, h }, t) {
  for (const { e } of legs) {
    e.sent ??= [];
    e.sent.push({ t, w, h });
    e.carries = { w: Math.max(e.carries?.w ?? 0, w), h: Math.max(e.carries?.h ?? 0, h) };
  }
}
