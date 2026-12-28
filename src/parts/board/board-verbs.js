// What can be said of a board: the next scene, and the case that starts again.

import {
  heardAt,
  isOptions,
  known,
  knownSound,
  LAST,
  problem,
  rig,
  soundedAs,
} from '../../part/index.js';
import { quote, site } from '../../problems.js';
import { fastest } from '../../stage/index.js';
import { cells } from '../cells/cells.js';
import { code } from '../code/code.js';
import { custom } from '../custom/custom.js';
import { knownStart } from '../custom/jump.js';
import { BLANK } from '../shared/content.js';
import { isPatch, secondsFor, soundsFor, stepsAndOptions, timesOf } from '../shared/steps.js';
import { slower } from './passing.js';
import { lettersOf } from './room.js';
import { isWay, kindOf, landingsIn, mean, ranOf, sceneAfter, waysIn } from './scenes.js';
import { bar, card, freePlace, goingCard, guest, passingCard, plate, words } from './things.js';
import { aheadOf, ordersIn } from './tray.js';
import { legsOf, stopOf } from './trips.js';
import { way } from './way.js';

export const TO_TAKES = ['move', 'd', 'sound'];

const LEG_S = 0.9;
const PASS_S = 0.35;
const RUN_S = 0.5;
const JUMP_S = 0.35;

/** The first scene. */
export function begin(board, things) {
  board.isFirst = true;
  board.scene = {};
  const scene = sceneAfter(board, {}, things);
  board.isFirst = false;
  enter(board, scene, { trips: [], isAnew: true });
}

export const boardVerbs = {
  /** The next scene, or several, one after the other. */
  to(...given) {
    const { film } = rig;
    const { steps, seconds, move, sounds } = scenesAndHow(this, given);
    film?.noteIfUnseen(this, seconds);
    const isSeen = film?.onStage(this) && !film.still;
    const isOne = steps.length === 1;
    const times =
      isSeen && !isOne
        ? timesOf(steps.length, film.t, seconds, () => film.untilNext(film.t))
        : steps.map(() => ({ d: [seconds].flat()[0] }));
    let over = 0;
    for (const [i, patch] of steps.entries()) {
      const { from, d } = times[i];
      if (from !== undefined && i) film.t = Math.max(film.t, from, over);
      const before = film?.events.length;
      const scene = sceneAfter(this, this.scene, patch);
      const landings = new Map(landingsIn(patch).filter(([key]) => scene[key]));
      const trips = tripsTo(this, scene, move[i], landings);
      const isGiven = isOne || seconds !== undefined;
      const how = { trips, landings, ...(isGiven ? { d } : { long: d }) };
      heard(this, sounds[i], () => enter(this, scene, how));
      // in the seconds that are given, but for what something brings when it has arrived
      if (isSeen && (seconds === undefined || trips.length)) over = overAt(film, before);
    }
    return this;
  },
  /** The first scene again with this patch, or the last one: from 'here'. */
  jump(patch, { d, from, sound } = {}) {
    const isHere = knownStart(from, this) === 'here';
    const scene = sceneAfter(this, isHere ? this.scene : this.scenes[0].values, patch);
    heard(this, knownSound(sound), () => enter(this, scene, { trips: [], isAnew: true, d }));
    return this;
  },
  reset() {
    return this.jump({});
  },
};

/** When all is over that was written down since then. */
const overAt = ({ events, t }, since) =>
  Math.max(t, ...events.slice(since).map((event) => event.t + event.d));

/** The patches that .to() was given, and the options behind them. What is sent goes with the patch that names it, else with the first. */
function scenesAndHow(board, given) {
  const names = new Set(given.filter(isOptions).slice(0, -1).flatMap(Object.keys));
  const isThing = (name) => !!board.scene[name] || names.has(name);
  const { steps, options } = stepsAndOptions(given, (last) => isPatch(last, TO_TAKES, isThing));
  const { move = {}, d, sound } = known(options, TO_TAKES, 'board.to()');
  const withStep = Object.entries(move).map(([key, way]) => [
    Math.max(
      0,
      steps.findIndex((patch) => key in patch),
    ),
    key,
    way,
  ]);
  return {
    steps: steps.length ? steps : [{}],
    seconds: secondsFor(d, steps),
    move: steps.map((_, i) =>
      Object.fromEntries(withStep.filter(([n]) => n === i).map(([, key, way]) => [key, way])),
    ),
    sounds: soundsFor(sound, steps),
  };
}

/** What goes in this step: the cards that get another place, and those that the author sends. */
function tripsTo(board, scene, move = {}, landings = new Map()) {
  const before = board.scene;
  const trips = [];
  const placeOf = (value) => value.in ?? [value.at, value.x, value.y].join();
  for (const [key, value] of Object.entries(scene)) {
    if (kindOf(key, value) !== 'card' || move[key] || !before[key]) continue;
    if (kindOf(key, before[key]) !== 'card') continue;
    if (placeOf(before[key]) !== placeOf(value) || landings.has(key))
      trips.push(tripOf(board, scene, key, []));
  }
  for (const [key, names] of Object.entries(move))
    if (isSent(scene, key)) trips.push(tripOf(board, scene, key, [names]));
  return trips.filter(Boolean);
}

/** Only a card, or words that are no thing, go along the arrows. */
function isSent(scene, key) {
  if (!scene[key] || kindOf(key, scene[key]) === 'card') return true;
  problem(
    `${quote(key)} is sent along the arrows, and it is no card`,
    'leave it out of move: it glides to its new place by itself; or send a card with words',
  );
  return false;
}

/** { key, stops, legs, start }: from where it stands, or the first name, past the others to its new place. */
function tripOf(board, scene, key, given) {
  const before = board.scene;
  const isThing = !!scene[key];
  const list =
    given.length && Array.isArray(given[0]) && typeof given[0][0] !== 'number' ? given[0] : given;
  const names = [...list];
  const own = (values) => values[key] && (values[key].in ?? key);
  if (before[key]) names.unshift(own(before));
  if (isThing) names.push(own(scene));
  const stops = names
    .map((name) => stopOf(board, scene, before, name))
    .filter((stop, i, all) => stop && !(i && stop.key && stop.key === all[i - 1]?.key));
  if (stops.length < 2) {
    if (!isThing)
      problem(
        `${quote(key)} is sent on ${board.title}, and nobody knows from where to where`,
        `write { move: { ${quote(key)}: ['from', 'to'] } }`,
      );
    return null;
  }
  const legs = legsOf(before, scene, stops);
  const holder = stops[0];
  const start = before[key]
    ? key
    : (holder.card ?? cardLike(before, holder, scene[key]?.card ?? key));
  return { key, stops, legs, start, isMessage: !isThing };
}

/** The card with the same words that stands where something sets out. */
function cardLike(scene, { key, row }, text) {
  if (key === undefined) return null;
  const path = (value) => {
    const { key: home, row: own } = mean(scene, value.in) ?? {};
    return home === key && (row === undefined || own === row);
  };
  const list = Object.entries(scene).filter(
    ([, value]) => value.card !== undefined && value.in && path(value),
  );
  return list.find(([, value]) => value.card === text)?.[0] ?? null;
}

/** Everything goes over into the next scene. What goes somewhere is there before what it causes changes. `long`: the seconds of what takes as long as its words, where others follow in the same call. */
function enter(board, scene, { trips, isAnew = false, d, long = 'long', landings = new Map() }) {
  const { film } = rig;
  const before = board.scene;
  const i = board.scenes.length;
  const t = film?.t ?? 0;
  const orders = ordersIn(scene, isAnew ? undefined : board.scenes.at(-1)?.orders, landings);
  const record = {
    ...{ values: scene, trips, isAnew, landings, orders, t },
    ...{ boxes: new Map(), site: site() },
  };
  board.scenes.push(record);
  board.scene = scene;
  // where something goes, that takes the seconds that are given
  const step = {
    ...{ board, before, scene, record, i, isAnew, trips, long },
    d: trips.length ? undefined : d,
  };
  const all = [...new Set([...Object.keys(before), ...Object.keys(scene)])];
  if (!trips.length || !film?.onStage(board) || film.still) {
    change(step, all);
    return { from: t, d: d ?? LAST.move };
  }
  const goes = new Set(trips.map(({ key }) => key));
  const moved = movedUp(step);
  const first = new Set([...trips.flatMap((trip) => setsOutWith(trip, before)), ...moved]);
  const early = all.filter((key) => first.has(key) && !goes.has(key));
  const late = all.filter((key) => !first.has(key) && !goes.has(key));
  film.beat(0.4);
  const legs = Math.max(...trips.map((trip) => trip.legs.length));
  const travellers = [];
  const { t: start, d: lasts } = board.journey(
    d ?? LEG_S + (legs - 1) * PASS_S,
    (t, seconds) =>
      film.later(t - film.t, () => {
        change(step, early);
        for (const trip of trips) travellers.push(launch(step, trip, { seconds, goes }));
      }),
    trips.map(({ key }) => quote(scene[key]?.card ?? key)).join(', '),
    d === undefined
      ? (t, seconds) =>
          Math.max(
            ...travellers.map(
              (one) => fastest(film, t, seconds, { on: [one] }) * slower(one.trips.at(-1).passing),
            ),
          )
      : undefined,
  );
  film.sound('send', start);
  film.sound('arrive', start + lasts);
  for (const one of travellers) if (one.isMessage) board.unkid(one);
  change(step, late);
  finish(
    step,
    trips.filter(({ isMessage }) => !isMessage),
  );
  return { from: start, d: lasts };
}

/** The sound that a scene is given is heard in place of the usual ones. `scene`: what happens then, and gives from when and how long. */
function heard(board, sound, scene) {
  const { film } = rig;
  const had = new Set(film?.sounds);
  const { from, d } = soundedAs(sound, scene);
  if (!sound || !film?.onStage(board) || film.still) return;
  film.sounds = film.sounds.filter((one) => had.has(one) || one.isNamed);
  for (const at of heardAt(sound, from, d)) film.namedSound(sound, at);
}

/** The cards of a tray that move when another one leaves it. */
const movedUp = ({ board, i, before, scene }) =>
  Object.keys(scene).filter(
    (key) =>
      before[key]?.in === scene[key].in &&
      aheadOf(key, before, board.scenes[i - 1]?.orders) !==
        aheadOf(key, scene, board.scenes[i].orders),
  );

/** What changes when it sets out: where it comes from, what it passes and its ways, and where it goes to if that is new. */
function setsOutWith({ stops, legs, start }, before) {
  const end = stops.at(-1).key;
  const all = [...stops, ...legs.flatMap(({ from, to }) => [from, to])];
  const passed = all.map(({ key }) => key).filter((key) => key !== end);
  return [start, ...passed, ...legs.map((leg) => leg.way), ...(before[end] ? [] : [end])];
}

/** One sets out, behind what it only passes. */
function launch(step, trip, { seconds, goes }) {
  const { board, before, scene, record, i } = step;
  const { film } = rig;
  const { key, stops, legs, isMessage, start } = trip;
  let node = board.things.get(key);
  if (isMessage || !before[key]) {
    node = make(
      step,
      key,
      isMessage ? { card: key } : scene[key],
      isMessage ? passingCard : goingCard,
    );
    node.isMessage = isMessage;
    board.setKids([...board.kids, node]);
  }
  node.trips ??= [];
  node.trips.push({ scene: i, key });
  node.change('trip', node.trips.length, { d: seconds });
  if (!isMessage) {
    const at = placeAt(record, key);
    node.change('box', at, { t: film.t + seconds, d: 0 });
  }
  const names = new Set(legs.flatMap(({ from, to }) => [from.key, to.key]));
  if (!isMessage) names.delete(stops.at(-1).key);
  if (start) names.delete(stops[0].key);
  const end = stops.at(-1).key;
  const passing = {
    ...{ from: film.t, until: film.t + seconds, scene: i, key, names, goes },
    text: isMessage ? key : wordsOn(scene[key]),
    least: isMessage ? 0 : scene[key].w,
    leaves: start ? null : stops[0].key,
    reaches: isMessage ? end : null,
    home: isMessage ? null : end,
  };
  board.passings.push(passing);
  node.trips.at(-1).passing = passing;
  return node;
}

/** What has arrived is now what the scene says of it. */
function finish(step, trips) {
  for (const { key } of trips)
    update(step, step.board.things.get(key), step.before[key], step.scene[key], true);
}

function placeAt(record, key, isPoint = true) {
  const at = isPoint ? [0, 0, 0] : [0, 0, 1, 1];
  at.isPoint = isPoint;
  record.boxes.set(key, at);
  return at;
}

/** These things go over into the new scene, now. */
function change(step, keys) {
  const { board, before, scene, isAnew } = step;
  const [had, has] = [before, scene].map((values) => new Set(waysIn(values).map(({ key }) => key)));
  const isThere = (values, ways, key) => (isWay(key) ? ways.has(key) : !!values[key]);
  const gone = [];
  const fresh = [];
  for (const key of keys) {
    const [was, is] = [isThere(before, had, key), isThere(scene, has, key)];
    const node = board.things.get(key);
    const isOther =
      was &&
      is &&
      (kindOf(key, before[key]) !== kindOf(key, scene[key]) ||
        !!node.fills !== (kindOf(key, scene[key]) === 'draw' && scene[key].in !== undefined) ||
        (isAnew && isElsewhere(before[key], scene[key])));
    if (was && (!is || isOther)) gone.push(node);
    if (is && (!was || isOther)) fresh.push(make(step, key, scene[key]));
    if (was && is && !isOther) update(step, node, before[key], scene[key]);
  }
  const kids = inLayers([...board.kids.filter((kid) => !gone.includes(kid)), ...fresh], scene);
  if (kids.length !== board.kids.length || kids.some((kid, n) => kid !== board.kids[n]))
    board.setKids(kids);
  reroute(step, keys, fresh);
}

/** What a way says, by its look: one with a colour, or a red one, more than a plain one, and that more than one that is not sure. */
function weightOf({ as, state } = {}) {
  if (as || state === 'no') return 2;
  return state === 'ghost' ? 0 : 1;
}

/** Of two ways on the same road the one that says more lies above. All else stays in its order. */
function inLayers(kids, scene) {
  const ways = kids
    .filter(({ kind }) => kind === 'way')
    .toSorted((a, b) => weightOf(scene[a.key]) - weightOf(scene[b.key]));
  return kids.map((kid) => (kid.kind === 'way' ? ways.shift() : kid));
}

const isElsewhere = (a, b) =>
  ['in', 'at', 'x', 'y'].some((name) => JSON.stringify(a[name]) !== JSON.stringify(b[name]));

/** The ways that stay go another way when something else stands there now. */
function reroute({ board, before, scene, i }, keys, fresh) {
  const isMoved = keys.some((key) => {
    if (isWay(key) || ['card', 'words'].includes(kindOf(key, scene[key] ?? before[key])))
      return false;
    const [a, b] = [before[key], scene[key]];
    return (
      !a ||
      !b ||
      isElsewhere(a, b) ||
      ['w', 'h', 'runs', 'holds', 'sub'].some(
        (name) => JSON.stringify(a[name]) !== JSON.stringify(b[name]),
      )
    );
  });
  if (!isMoved) return;
  for (const node of board.kids)
    if (node.kind === 'way' && !fresh.includes(node)) {
      node.routes.push(i);
      node.change('route', node.routes.length - 1);
    }
}

/** A thing that comes. */
function make(step, key, value, kind) {
  const { board, record, i } = step;
  const name = kindOf(key, value);
  const node = MAKE[name](board, key, value, kind);
  Object.assign(node, { board, key, kind: name });
  if (node !== board) node.maker = board;
  if (name === 'way') node.routes = [i];
  else node.tracks.box.first = placeAt(record, key, name === 'card');
  if (name === 'plate') node.show(value, { d: 0 });
  board.things.set(key, node);
  return node;
}

const wordsOn = ({ card: text }) => String(text) || BLANK;

const MAKE = {
  plate: (_board, key, value) => {
    const node = plate(value.name ?? key, {
      icon: value.icon,
      sub: value.sub,
      state: value.state === 'off' ? null : value.state,
      as: value.as,
    });
    node.tracks.closed.first = value.state === 'off' ? 1 : 0;
    node.tracks.ran.first = ranOf(key, value);
    node.tracks.body.first = { runs: value.runs, holds: value.holds };
    return node;
  },
  card: (_board, _key, value, kind = card) => {
    const { w = 0, crossed, sub, state, as } = value;
    return kind(wordsOn(value), { wide: w, crossed: crossed ? 1 : 0, sub, state, as });
  },
  words: (_board, _key, { words: text, size, as }) =>
    words(String(text), { letters: lettersOf({ size }), as }),
  bar: (_board, _key, { bar: share, name, sub, as }) => bar(share, { name, sub, as }),
  way: (_board, _key, { state, as, short = 0 }) => way({ state, as, short }),
  empty: () => freePlace({}),
  code: (board, key, { code: text, size }) => standing(board, key, code('', text, { size })),
  cells: (board, key, { cells: n, of, as }) => {
    const all = of ?? n;
    const one = cells(all, { columns: columnsOf(all), ...(of === undefined ? { as } : {}) });
    if (of !== undefined && as === undefined) one.empty();
    if (of !== undefined) one.fill(n, { as });
    return standing(board, key, one);
  },
  draw: (board, key, value) =>
    value.in === undefined ? standing(board, key, drawingOf(value)) : drawingIn(board, key, value),
};

/** So many in a row that the last row is full, if the whole is not too long then. */
function columnsOf(n) {
  const slant = (columns) => Math.abs(Math.log((columns * columns) / n / 1.6));
  const full = Array.from({ length: n }, (_, i) => i + 1).filter((columns) => n % columns === 0);
  const best = full.toSorted((a, b) => slant(a) - slant(b))[0];
  return slant(best) < 1.2 ? best : undefined;
}

const NOT_ITS_OWN = ['draw', 'in', 'at', 'x', 'y', 'w', 'h'];
const stepsOf = ({ steps }) => (Array.isArray(steps) ? steps : []);
/** The states of a drawing: its numbers move, its words turn over, and it reads them. */
const statesOf = (value) =>
  Object.fromEntries(
    Object.entries(value).filter(
      ([name, given]) => !NOT_ITS_OWN.includes(name) && !(name === 'steps' && Array.isArray(given)),
    ),
  );
const drawingOf = (value, draw = value.draw) =>
  custom({
    w: value.w ?? 300,
    h: value.h ?? 200,
    state: statesOf(value),
    steps: stepsOf(value),
    draw,
  });

/** In a plate it is as large as the words there, and is told how large its room is, `v.w` and `v.h`, also while the plate grows. */
function drawingIn(board, key, value) {
  let node;
  const one = drawingOf(value, function (pen, v, tools) {
    const [w, h] = node.now.box.slice(2).map((px) => px / board.plan.growth);
    value.draw.call(this, pen, { ...v, w, h }, tools);
  });
  node = standing(board, key, one);
  node.fills = true;
  return node;
}

function standing(board, key, one) {
  const node = guest({});
  node.members.first = [one];
  node.ever.add(one);
  one.maker = node;
  board.guests ??= new Map();
  board.guests.set(key, node);
  return node;
}

const differs = (before, value, ...names) =>
  names.some((name) => JSON.stringify(before?.[name]) !== JSON.stringify(value[name]));

/** What is different of a thing that stays. `isThere`: it has just come to its place. */
function update(step, node, before, value, isThere = false) {
  const { isAnew } = step;
  const d = step.d ?? (isAnew ? JUMP_S : undefined);
  const how = d === undefined ? {} : { d };
  const kind = kindOf(node.key, value);
  const give = (name, given = null, more) => {
    const track = node.tracks[name];
    if ((track.target() ?? null) !== given) node.change(name, given, { ...how, ...more });
  };
  CHANGE[kind]({
    node,
    value,
    give,
    how,
    d,
    long: step.long,
    isNew: (...names) => differs(before, value, ...names),
  });
  if (kind !== 'way' && !isThere) place(step, node, before, value);
}

const CHANGE = {
  empty() {},
  way({ value, give }) {
    give('short', value.short ?? 0);
    give('state', value.state);
    give('as', value.as);
  },
  plate({ node, value, give, how }) {
    give('state', value.state === 'off' ? null : value.state);
    give('closed', value.state === 'off' ? 1 : 0);
    give('as', value.as);
    give('name', value.name ?? node.key);
    give('icon', value.icon);
    give('sub', value.sub);
    node.show(value, how);
    give('ran', ranOf(node.key, value), { d: how.d ?? RUN_S });
  },
  card({ value, give, d }) {
    give('state', value.state);
    give('as', value.as);
    give('sub', value.sub);
    give('words', wordsOn(value));
    give('wide', value.w ?? 0, d === undefined ? {} : { d });
    give('crossed', value.crossed ? 1 : 0);
  },
  words({ value, give }) {
    give('letters', lettersOf(value));
    give('as', value.as);
    give('words', String(value.words));
  },
  bar({ value, give, d, long, isNew }) {
    give('as', value.as);
    give('name', value.name);
    give('sub', value.sub);
    if (isNew('bar')) give('share', value.bar, { d: d ?? long });
  },
  code({ node, value, isNew }) {
    if (isNew('code')) node.kids[0].to(value.code);
  },
  cells({ node, value, isNew }) {
    if (!isNew('cells', 'as')) return;
    if (value.of === undefined) node.kids[0].to(value.cells);
    else node.kids[0].fill(value.cells, { as: value.as });
  },
  draw({ node, value, d }) {
    node.kids[0].to(statesOf(value), ...(d === undefined ? [] : [{ d }]));
  },
};

const PLACES = ['in', 'at', 'x', 'y', 'w', 'h'];
/** What else makes a thing larger or smaller. */
const SIZES = { card: ['card'], words: ['words', 'size'], plate: ['runs', 'holds', 'sub'] };
/** Half way through a change of words nothing of them is seen. */
const HALF_S = 0.21;

/** A card goes along with what it stands in. */
function isCarried({ before: old, scene }, before, value) {
  if (value.in === undefined || value.in !== before?.in) return false;
  const [was, is] = [old, scene].map((values) => values[mean(values, value.in)?.key]);
  return !!was && !!is && differs(was, is, ...PLACES, ...SIZES.plate);
}

/** It glides to another place. Other words have another width: their middle is there between the old and the new ones. */
function place(step, node, before, value) {
  const { record, d } = step;
  const kind = kindOf(node.key, value);
  const isMoved =
    differs(before, value, ...PLACES, 'size') ||
    isCarried(step, before, value) ||
    movedUp(step).includes(node.key);
  const hasTick = kind === 'card' && [before, value].filter(({ state }) => state === 'ok').length;
  const isTicked = hasTick === 1;
  if (!isMoved && !isTicked && !(SIZES[kind] && differs(before, value, ...SIZES[kind]))) return;
  const at = placeAt(record, node.key, kind === 'card');
  const { film } = rig;
  const isInPlace = !isMoved && kind !== 'plate' && film?.onStage(node);
  const start = Math.max(film?.t ?? 0, node.readyAt);
  if (isInPlace && isTicked) node.change('box', at, { d: LAST.state });
  else if (isInPlace) node.change('box', at, { t: start + HALF_S, d: 0 });
  else node.change('box', at, d === undefined ? {} : { d });
}
