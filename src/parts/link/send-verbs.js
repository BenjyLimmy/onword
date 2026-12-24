// The verbs of a link that send something along it.

import { clamp, rig } from '../../part/index.js';
import { nothing } from '../../problems.js';
import { FAIL_S, failureOf } from '../shared/failed-message.js';
import { LEG_S, letFall, makeMessage, registerTravel, rideLegs } from '../shared/message.js';

export const SEND_OPTIONS = {
  send: ['as', 'locked', 'stay', 'refused', 'lost'],
  reply: ['as', 'locked', 'stay', 'refused', 'lost'],
};

export const sendVerbs = {
  send(what, options) {
    return sendAlong(this, what, options, false);
  },
  reply(what, options) {
    return sendAlong(this, what, options, true);
  },
};

/** How a message ends that does not arrive, and on which leg: before the last thing, or where the line is cut, in its middle leg. */
function failsOn(link, back, options) {
  const isCut = link.now.broken > 0.5;
  const how = failureOf(options, isCut, link.title);
  if (!how) return null;
  const legs = link.ends.length - 1;
  const lastLeg = back ? 0 : legs - 1;
  return { how, isCut, back, leg: isCut ? Math.floor((legs - 1) / 2) : lastLeg };
}

/** Where a message begins and ends, counted in half legs. What gets lost ends within its leg. */
function stationsOf(legs, back, fails) {
  const last = 2 * legs - 1;
  const from = back ? last : 0;
  if (fails?.how === 'lost') return [from, 2 * fails.leg + (back ? 0.65 : 0.35)];
  return [from, back ? 0 : last];
}

function nameOfCargo(m, what, isPart) {
  if (isPart) return what.title;
  return m.text ? `"${m.text}"` : 'a message';
}

/** A part that was sent over this line and still stands at its end goes in there when the next one sets out, and not at the time it was given. */
function takeInEarlier(link, t) {
  const { film } = rig;
  const { members } = link;
  const there = members.target(t);
  const late = members.keys.filter((k) => k.t > t).map((k) => k.t);
  if (!late.length) return;
  members.keys = members.keys.filter((k) => k.t <= t);
  film.events = film.events.filter(
    (e) => !(e.kind === 'leave' && there.includes(e.node) && e.t > t),
  );
  film.sounds = film.sounds.filter((s) => !(s.kind === 'leave' && late.includes(s.t)));
  const now = film.t;
  film.t = t;
  link.setKids([]);
  film.t = now;
}

function sendAlong(link, what = '', { as, locked, stay, ...ending } = {}, back) {
  const { film } = rig;
  const wasThere = film.onStage(link);
  const ends = [link.ends[0], link.ends.at(-1)];
  const [start, goal] = back ? ends.reverse() : ends;
  film.t = film.together(link, start);
  film.beat(0.4);
  if (film.reveal(link) && !film.onStage(link)) return nothing;
  // the message follows the tip of the line
  if (!wasThere && !film.still)
    link.ready = Math.min(link.ready, Math.max(film.t, ...link.ends.map((end) => end.readyAt)));
  if (stay || film.still || !film.speaking) link.passing = false;
  else if (!wasThere && link.passing === undefined) link.passing = true;
  if (what.isNothing) return nothing;

  const { m, isPart } = makeMessage(link, what, { as, locked });
  const begin = Math.max(film.t, link.readyAt);
  m.legs = (s) => s.ways;
  m.stops = link.ends;
  m.sides = [link.now.from, link.now.to];
  m.fails = failsOn(link, back, ending);
  takeInEarlier(link, begin);
  link.kid(m);
  m.ready = begin;

  const legs = link.ends.length - 1;
  const [from, to] = stationsOf(legs, back, m.fails);
  const turn = { t: begin, back, whole: back && !wasThere && link.passing !== false };
  link.turns ??= [];
  link.turns.push(turn);
  m.change('go', from, { t: begin, d: 0 });
  registerTravel(
    link,
    m,
    LEG_S,
    (t, d, one) => rideLegs(m, from, to, t, d, one),
    Math.ceil(Math.abs(to - from) / 2),
    `${nameOfCargo(m, what, isPart)}, sent`,
  );
  link.lands = film.t + (m.fails ? FAIL_S : 0);
  turn.until = link.lands;
  m.goal = m.fails ? null : { node: goal, stop: back ? 0 : legs, t: film.t };
  // a part stays until the next word can open it
  const stays = isPart ? clamp(film.limit - film.t + 0.1, 0.8, 2) + 1.5 : 0;
  const remove = () => link.unkid(m);
  if (m.fails) letFall(m, film.t, remove);
  else film.later(stays, remove);
  film.sound('send', film.t);
  film.sent(link, goal, m);
  return isPart ? (m.kids[0] ?? what) : m;
}
