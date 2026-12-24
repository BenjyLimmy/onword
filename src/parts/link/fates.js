// What becomes of each mark that sets out on a link: it is taken in, waits before that, is lost with
// the thing that it goes to, or is refused at its door. All of it is worked out from what the film
// wrote down, so a frame depends on its second only.

import { LAST, rig } from '../../part/index.js';
import { beginningsBetween, endBetween, isEnded } from '../shared/ended.js';
import { GAP_PX, lastBefore, sizeOfMarks, USUAL_ROAD } from './traffic.js';

/** The step in which the times at which they set out are looked for. */
const LOOK_S = 0.05;
/** One that begins so much later than it is there has waited. */
const WAITED_S = 0.01;
const JUST_BEFORE_S = 0.001;
/** From what is refused to the thing that refuses it. */
const DOOR_PX = 4;

/** When each of them sets out, up to a second of the film. */
function timesOfSetting({ sent }, until) {
  const [first] = sent.keys;
  const times = [];
  if (!first) return times;
  let before = sent.at(first.t);
  let next = Math.floor(before) + (before % 1 ? 1 : 0);
  for (let t = first.t; t < until; t += LOOK_S) {
    const now = sent.at(t + LOOK_S);
    for (; next < now; next++) times.push(t + (LOOK_S * (next - before)) / (now - before));
    before = now;
  }
  return times;
}

/** When the work on one that begins at t is done, at the rates of the thing that does it. */
function workDone(served, t) {
  let left = 1;
  let at = t;
  let rate = lastBefore(served, t)?.rate ?? Infinity;
  for (const next of served.filter((x) => x.t > t)) {
    const seconds = next.t - at;
    if (left / rate <= seconds) break;
    left -= rate * seconds;
    at = next.t;
    rate = next.rate;
  }
  return at + left / rate;
}

/** When the film is over, or how far it is written down. */
const horizon = ({ duration, t }) => (duration ?? t) + LOOK_S;

/** How many of those before it are still in the line at t. */
function countAhead(all, one, t) {
  let ahead = 0;
  for (let i = all.indexOf(one) - 1; i >= 0; i--) {
    const { begins, lost } = all[i];
    if (begins <= t) break;
    if (lost > t) ahead += 1;
  }
  return ahead;
}

/** Where the middle of one stands that has so many before it, in px of the road. */
export const placeOf = (ahead, road, size) => road.all - size.px - size.front - ahead * size.slot;

/** The furthest that one can be at t: behind those that wait before it, or else at the door. */
const placeInLine = (all, one, t, road, size) =>
  one.stands < Infinity
    ? placeOf(countAhead(all, one, t - JUST_BEFORE_S), road, size)
    : doorOf(road, size);

/** Where the middle of one stands whose front is at the door of the thing at the end. */
export const doorOf = (road, size) => road.all - size.px - DOOR_PX;

/** When it comes to the end of the line, which goes on while it is on its way. */
function timeOfStanding(all, one, road, size) {
  let t = one.from;
  for (let before = -Infinity; t > before; ) {
    before = t;
    t = one.from + Math.max(0, placeOf(countAhead(all, one, t), road, size)) / size.pace;
  }
  return t;
}

/**
 * Whether what comes at t is refused. That is over when a later word of the film brings somebody
 * back who takes it in.
 */
function refusesAt({ traffic: { refused }, ends }, t) {
  const last = lastBefore(refused, t);
  if (!last?.on) return false;
  return beginningsBetween(ends.at(-1), last.t, t).every(({ by }) => by === last.cue);
}

/** The first moment at which a thing that is still before it on its way is ended, or null. */
function blowOn({ link, road, size: { pace } }, { from }, until) {
  const [, ...stops] = link.ends;
  const moments = stops.map((stop, i) => {
    const passes = road.legs?.[i + 1]?.from;
    return endBetween(stop, from, Math.min(until, from + (passes ?? Infinity) / pace));
  });
  const blows = moments.filter((t) => t !== null);
  return blows.length ? Math.min(...blows) : null;
}

/** Nobody goes on sending to what is ended, unless the author says that they are refused there. */
function isSent({ ends, ...link }, from, comes) {
  const [sender, ...stops] = ends;
  if (isEnded(sender, from)) return false;
  if (!stops.some((stop) => isEnded(stop, from))) return true;
  const wasSeen = endBetween(stops.at(-1), from - LAST.over, from) === from - LAST.over;
  return wasSeen && refusesAt({ ends, ...link }, comes);
}

/**
 * All that ever set out on this link: { from, arrives, stands, begins, lost, how, at }. `arrives`: at
 * the first place of the line; `stands`: when it comes to the end of the line; `begins`: when it is
 * taken in; `lost`: when it goes no further, `at` so many px of the road, and `how`: 'cut' off with the
 * line, 'struck' with the thing it goes to, or 'refused'.
 */
export function fatesOn(link, road = USUAL_ROAD) {
  const { film } = rig;
  const { traffic, ends, tracks } = link;
  const size = sizeOfMarks(traffic);
  const legs = road.legs?.map((leg) => Math.round(leg.from / 10)).join() ?? '';
  const key = `${Math.round(road.all / 10)} ${legs} ${Math.round(horizon(film) * 20)}`;
  const known = traffic.known.get(key);
  if (known) return known;
  const line = { all: [], free: -Infinity, link: { traffic, ends }, road, size };
  for (const from of timesOfSetting(traffic, horizon(film))) {
    const atDoor = from + doorOf(road, size) / size.pace;
    if (!isSent(line.link, from, atDoor)) continue;
    const one = { from, arrives: from + placeOf(0, road, size) / size.pace };
    Object.assign(one, { stands: Infinity, begins: Infinity, lost: Infinity });
    line.all.push(one);
    const atGap = from + (road.gapAt - GAP_PX - size.px / 2) / size.pace;
    if (tracks.broken.at(atGap) > 0.5) cutOff(line, one, atGap);
    else comeToEnd(line, one, atDoor);
  }
  traffic.known.set(key, line.all);
  return line.all;
}

/** It goes no further from t on. `most`: how far it can be then. */
function lose({ all, road, size }, one, how, t, most = placeInLine(all, one, t, road, size)) {
  const at = Math.min((t - one.from) * size.pace, most);
  Object.assign(one, { how, lost: t, at, begins: Infinity });
}

function cutOff(line, one, atGap) {
  const blow = blowOn(line, one, atGap);
  lose(line, one, blow === null ? 'cut' : 'struck', blow ?? atGap);
}

/** `line.free`: when the thing at the end can take the next one. */
function comeToEnd(line, one, atDoor) {
  const { all, link, road, size } = line;
  const { from, arrives } = one;
  const goal = link.ends.at(-1);
  // somebody new has nothing at hand
  if (line.free > arrives && endBetween(goal, from, arrives) !== null) line.free = -Infinity;
  const begins = Math.max(arrives, line.free);
  if (begins > arrives + WAITED_S) one.stands = timeOfStanding(all, one, road, size);
  const comes = Math.min(one.stands, atDoor);
  const isRefused = refusesAt(link, comes);
  const blow = isEnded(goal, from) ? null : blowOn(line, one, isRefused ? comes : begins);
  if (blow !== null) lose(line, one, 'struck', blow);
  else if (isRefused) lose(line, one, 'refused', comes);
  else takeIn(line, one, begins);
}

function takeIn(line, one, begins) {
  const { link, road, size } = line;
  const first = placeOf(0, road, size);
  one.begins = begins;
  line.free = workDone(link.traffic.served, begins);
  // one that is only half in is lost as well
  const blow = blowOn(line, one, begins + (road.all - first) / size.pace);
  if (blow !== null && blow > begins)
    lose(line, one, 'struck', blow, first + (blow - begins) * size.pace);
}

const isWaiting = ({ stands, begins, lost }, t) => stands <= t && begins > t && lost > t;

/** In the film, and not before its beginning. */
const isBy = (moment, t) => moment > 0 && moment <= t;

const count = (link, road, isMeant) =>
  link.traffic ? fatesOn(link, road).filter(isMeant).length : 0;

/** How many wait at the end of the link at t. */
export const waitingAt = (link, t, road) => count(link, road, (one) => isWaiting(one, t));

/** How many were taken in up to t. */
export const servedBy = (link, t, road) => count(link, road, ({ begins }) => isBy(begins, t));

/** How many got lost or were refused up to t. */
export const lostBy = (link, t, road) => count(link, road, ({ lost }) => isBy(lost, t));
