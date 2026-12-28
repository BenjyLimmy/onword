// The steps of a film: what goes where and how fast, what that leads to and how long the result stands.
import { isPassing } from './changes.js';
import { newNames } from './new-names.js';
import { oncePerFilm } from './once.js';
import { story } from './story.js';
import { describe } from './story-text.js';
import { RATE, travels } from './travels.js';

const RESULT_S = 3; // what a message did is told at a later word, but not later than this
const LATER_S = 0.3; // what begins so long after a step in its own function is a second move

/** Whether two things are one, or one stands in the other. */
const isAkin = (a, b) =>
  a === b || a.within?.(b) || b.within?.(a) || (!!a.owner && a.owner === b.owner);

const FLIGHT_S = 1.5; // the camera only leans closer in less

/** Whether the camera goes so far that this is a step of its own. */
const isFlight = ({ kind, d }) => kind === 'camera' && d >= FLIGHT_S;

/** Whether an event changes nothing that has to be taken in. */
const isQuiet = (e) =>
  (['mark', 'focus', 'camera'].includes(e.kind) && !isFlight(e)) ||
  !(e.t > 0 || e.d > 0) ||
  e.passing ||
  e.after;

const isSending = (e) => e.kind === 'journey' && e.node?.def.overlay;

/** What one step has in common: the word that sets it going, or the place between two lines. */
function keyOf(film, { cue, kind, t }) {
  if (cue) return cue;
  const card = film.chapters.findIndex((one) => t >= one.t - 0.02 && t < one.until - 0.02);
  if (card >= 0) return `card ${card}`;
  const line = film.lines.findLastIndex((l) => l.end <= t + 0.02);
  const isWithPicture =
    kind === 'show' || film.pictures.some((p) => p.t > 0 && !p.cue && Math.abs(p.t - t) < 2);
  return `after ${line}${isWithPicture ? ' picture' : ''}`;
}

function stepOf(film, cue, events) {
  const t = Math.min(...events.map((e) => e.t));
  const end = Math.max(...events.map((e) => e.t + e.d));
  const next = film.lines.find((l) => l.start > t) ?? film.lines.at(-1);
  const isPictureOf = (p) => p.t > 0 && p.t >= t - 0.01 && p.t <= end && (!p.cue || p.cue === cue);
  return {
    cue,
    events,
    t,
    end,
    line: cue ? cue.source : (next?.line ?? 0),
    word: cue?.word ?? null,
    picture: events.some((e) => e.kind === 'show') || film.pictures.some(isPictureOf),
  };
}

/** The steps in the order of time, each with its events. */
function eventSteps(film) {
  const groups = new Map();
  for (const e of film.events) {
    if (isQuiet(e) || (film.lines[0] && e.t + e.d <= 0)) continue;
    const key = keyOf(film, e);
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups]
    .map(([key, events]) => stepOf(film, typeof key === 'string' ? null : key, events))
    .sort((a, b) => a.t - b.t || a.end - b.end);
}

/** Adds what moves in each step. */
function addMoves(list, going) {
  const stepAt = (way) =>
    list.findLast((s) => s.t <= way.t + 0.08 && s.end >= way.t + way.d / 2 - 0.05);
  for (const step of list) {
    const { t, end, events, picture } = step;
    const isDuring = (way) => way.t + way.d / 2 >= t - 0.02 && way.t + way.d / 2 <= end + 0.05;
    const ways = going.filter((way) => isDuring(way) && stepAt(way) === step);
    const sent = events.filter(isSending).flatMap((e) => e.node.ends);
    const swift = going.many
      .slice(Math.floor(t * RATE), Math.ceil(end * RATE))
      .sort((a, b) => b - a);
    Object.assign(step, {
      ways,
      sent,
      moves: picture || ways.length > 0 || sent.length > 0 || events.some(isFlight),
      turned: events
        .filter((e) => e.node && !['enter', 'leave'].includes(e.kind))
        .map((e) => e.node),
      // only messages: the next one takes over from the last, and what the last one did is still seen while it is on its way
      talks: sent.length > 0 && !picture && ways.every((way) => way.carrier),
      atOnce: swift[Math.min(5, swift.length - 1)] ?? 0, // for a fifth of a second
    });
  }
}

/** What a message did there, told at a later word, is still its own step: `shows` is the step whose result a step shows. */
function addResults(list) {
  for (const [i, step] of list.entries()) {
    const { end, sent, ways, turned } = step;
    if (!sent.length) continue;
    const carriers = ways.filter((way) => way.node.def.carrier);
    const goals = [...sent, ...carriers.flatMap((way) => way.node.ends ?? []), ...turned];
    const isResult = ({ t, moves, turned }) =>
      t >= end - 0.05 &&
      t <= end + RESULT_S &&
      !moves &&
      turned.length > 0 &&
      turned.every((node) => goals.some((goal) => isAkin(node, goal)));
    for (const later of list.slice(i + 1)) {
      if (!isResult(later)) break;
      later.shows = step.shows ?? step;
    }
  }
}

/** Whether in this moment a message turns into something in this box, which makes room for it. */
const makesRoomForMessage = ({ flights }, box, t) =>
  flights.some(
    (flight) => flight.from.handed && flight.to.within(box) && Math.abs(flight.t - t) < LATER_S,
  );

/** In one function: something arrives, and at once the parts go somewhere. @returns {{ stands, t } | undefined} */
function secondMove(film, { cue, t, end, events, ways }) {
  const picture = film.pictures.find(
    (p) => p.cue === cue && p.t > t + LATER_S && p.t <= end && p.t > 0,
  );
  const goesAt = (time) => ways.some((way) => !way.carrier && Math.abs(way.t - time) < 0.15);
  const second =
    picture ??
    events.find(
      (e) =>
        e.kind === 'arrange' &&
        e.node?.def.layout &&
        e.t > t + LATER_S &&
        goesAt(e.t) &&
        !makesRoomForMessage(film, e.node, e.t),
    );
  if (!second) return undefined;
  const arrivals = events.filter(isSending).map((e) => e.t + e.d);
  const before = Math.max(0, ...arrivals.filter((time) => time <= second.t + 0.02));
  return before ? { stands: second.t - before, t: second.t } : undefined;
}

/** Adds how long the result of each step stands. One small change in its place after the other is one step. */
function addPauses(film, list) {
  for (const [i, step] of list.entries()) {
    const later = list.slice(i + 1).filter((x) => x.t > step.t + 0.02);
    const isSame = (x) => x.shows && (x.shows === step || x.shows === step.shows);
    const next = later.find((x) => (x.moves || step.moves) && !isSame(x));
    const soon = later.find((x) => x === next || x.t >= step.end);
    step.next = next;
    step.rest = (next?.t ?? film.duration) - step.end;
    step.stands = (soon ? Math.min(soon.t, next?.t ?? Infinity) : film.duration) - step.end;
    step.within = secondMove(film, step);
  }
}

/** Adds the sentence of each step, the names that are new in it, and what the step leads to. */
function addWords(film, list) {
  const rows = story(film);
  const named = new Set();
  for (const step of list) {
    const { cue, events, t } = step;
    const row = cue && rows.findLast((r) => r.line.index === cue.line && cue.at >= r.start - 0.2);
    step.names = row && !named.has(row) ? newNames(film).get(row) : [];
    if (row) named.add(row);
    step.text = row?.text ?? '';
    const results = events.filter((e) => (!isPassing(e) || isFlight(e)) && e.t >= t - 0.01);
    step.leads = describe(film, results)
      .map(({ text }) => text)
      .join(', ');
  }
}

/**
 * The steps: what one word sets going, or what is written between two lines.
 * @returns {{ line, word, cue, t, end, ways, leads, stands, rest, next, atOnce, names, text }[]}  ways: what travels; stands: seconds from its end to the next change, negative when that comes before the end; rest: to the next step
 */
export const steps = oncePerFilm((film) => {
  const list = eventSteps(film);
  const all = travels(film);
  addMoves(
    list,
    Object.assign(
      all.filter((way) => !way.flow),
      { many: all.many },
    ),
  );
  addResults(list);
  addPauses(film, list);
  addWords(film, list);
  return list;
});

/** Over how many links, or other ways, one function sends. */
export const countSenders = ({ events }) =>
  new Set(events.filter((e) => isSending(e) && e.d).map(({ node }) => node)).size;

/** What one function sends one after the other: when each sets out. */
export const sendingTimes = ({ events }) => {
  const times = events.filter((e) => isSending(e) && e.d).map((e) => Math.round(e.t * 100) / 100);
  return [...new Set(times)].sort((a, b) => a - b);
};
