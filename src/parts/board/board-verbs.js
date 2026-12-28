// What can be said of a board: the next scene, and the case that starts again.

import { problem, rig } from '../../part/index.js';
import { quote, site } from '../../problems.js';
import { fastest } from '../../stage/index.js';
import { cells } from '../cells/cells.js';
import { code } from '../code/code.js';
import { custom } from '../custom/custom.js';
import { wordsPx } from './room.js';
import { isWay, kindOf, mean, ranOf, sceneAfter, waysIn } from './scenes.js';
import { bar, card, goingCard, guest, passingCard, plate, words } from './things.js';
import { legsOf, stopOf } from './trips.js';
import { way } from './way.js';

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
  to(patch, { move, d } = {}) {
    const scene = sceneAfter(this, this.scene, patch);
    const trips = tripsTo(this, scene, move);
    enter(this, scene, { trips, d });
    return this;
  },
  jump(patch, { d } = {}) {
    const scene = sceneAfter(this, this.scenes[0].values, patch);
    enter(this, scene, { trips: [], isAnew: true, d });
    return this;
  },
  reset() {
    return this.jump({});
  },
};

/** What goes in this step: the cards that get another place, and those that the author sends. */
function tripsTo(board, scene, move = {}) {
  const before = board.scene;
  const trips = [];
  const placeOf = (value) => value.in ?? [value.at, value.x, value.y].join();
  for (const [key, value] of Object.entries(scene)) {
    if (kindOf(key, value) !== 'card' || move[key] || !before[key]) continue;
    if (kindOf(key, before[key]) !== 'card') continue;
    if (placeOf(before[key]) !== placeOf(value)) trips.push(tripOf(board, scene, key, []));
  }
  for (const [key, names] of Object.entries(move)) trips.push(tripOf(board, scene, key, [names]));
  return trips.filter(Boolean);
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

/** Everything goes over into the next scene. What goes somewhere is there before what it causes changes. */
function enter(board, scene, { trips, isAnew = false, d }) {
  const { film } = rig;
  const before = board.scene;
  const i = board.scenes.length;
  const record = { values: scene, trips, isAnew, boxes: new Map(), site: site() };
  board.scenes.push(record);
  board.scene = scene;
  // where something goes, that takes the seconds that are given
  const step = { board, before, scene, record, i, isAnew, d: trips.length ? undefined : d, trips };
  const all = [...new Set([...Object.keys(before), ...Object.keys(scene)])];
  if (!trips.length || !film?.onStage(board) || film.still) {
    change(step, all);
    return;
  }
  const goes = new Set(trips.map(({ key }) => key));
  const first = new Set(trips.flatMap((trip) => setsOutWith(trip, before)));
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
        for (const trip of trips) travellers.push(launch(step, trip, seconds));
      }),
    trips.map(({ key }) => quote(scene[key]?.card ?? key)).join(', '),
    d === undefined ? (t, seconds) => fastest(film, t, seconds, { on: travellers }) : undefined,
  );
  film.sound('send', start);
  film.sound('arrive', start + lasts);
  for (const one of travellers) if (one.isMessage) board.unkid(one);
  change(step, late);
  finish(
    step,
    trips.filter(({ isMessage }) => !isMessage),
  );
}

/** What changes when it sets out: where it comes from, what it passes and its ways, and where it goes to if that is new. */
function setsOutWith({ stops, legs, start }, before) {
  const end = stops.at(-1).key;
  const all = [...stops, ...legs.flatMap(({ from, to }) => [from, to])];
  const passed = all.map(({ key }) => key).filter((key) => key !== end);
  return [start, ...passed, ...legs.map((leg) => leg.way), ...(before[end] ? [] : [end])];
}

/** One sets out, behind what it only passes. */
function launch(step, trip, seconds) {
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
  for (const [name, value] of Object.entries(scene))
    if (value.in !== undefined && name !== key && names.has(mean(scene, value.in)?.key))
      names.add(name);
  board.passings.push({ from: film.t, until: film.t + seconds, names });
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
        (isAnew && isElsewhere(before[key], scene[key])));
    if (was && (!is || isOther)) gone.push(node);
    if (is && (!was || isOther)) fresh.push(make(step, key, scene[key]));
    if (was && is && !isOther) update(step, node, before[key], scene[key]);
  }
  if (gone.length || fresh.length)
    board.setKids([...board.kids.filter((kid) => !gone.includes(kid)), ...fresh]);
  reroute(step, keys, fresh);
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
  card: (_board, _key, { card: text, sub, state, as }, kind = card) =>
    kind(String(text), { sub, state, as }),
  words: (_board, _key, { words: text, size, as }) =>
    words(String(text), { px: wordsPx({ size }), as }),
  bar: (_board, _key, { bar: share, name, sub, as }) => bar(share, { name, sub, as }),
  way: (_board, _key, { state, as }) => way({ state, as }),
  code: (board, key, { code: text, size }) => standing(board, key, code('', text, { size })),
  cells: (board, key, { cells: n, of, as }) => {
    const all = of ?? n;
    const one = cells(all, { columns: columnsOf(all), ...(of === undefined ? { as } : {}) });
    if (of !== undefined && as === undefined) one.empty();
    if (of !== undefined) one.fill(n, { as });
    return standing(board, key, one);
  },
  draw: (board, key, value) => standing(board, key, drawingOf(value)),
};

/** So many in a row that the last row is full, if the whole is not too long then. */
function columnsOf(n) {
  const slant = (columns) => Math.abs(Math.log((columns * columns) / n / 1.6));
  const full = Array.from({ length: n }, (_, i) => i + 1).filter((columns) => n % columns === 0);
  const best = full.toSorted((a, b) => slant(a) - slant(b))[0];
  return slant(best) < 1.2 ? best : undefined;
}

const NOT_ITS_OWN = ['draw', 'at', 'x', 'y', 'w', 'h'];
/** The numbers of a drawing: they move, and it reads them. */
const numbersOf = (value) =>
  Object.fromEntries(Object.entries(value).filter(([name]) => !NOT_ITS_OWN.includes(name)));
const drawingOf = (value) =>
  custom({ w: value.w ?? 300, h: value.h ?? 200, state: numbersOf(value), draw: value.draw });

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
    isNew: (...names) => differs(before, value, ...names),
  });
  if (kind !== 'way' && !isThere) place(step, node, before, value);
}

const CHANGE = {
  way({ value, give }) {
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
  card({ value, give }) {
    give('state', value.state);
    give('as', value.as);
    give('sub', value.sub);
    give('words', String(value.card));
  },
  words({ value, give }) {
    give('as', value.as);
    give('words', String(value.words));
  },
  bar({ value, give, d, isNew }) {
    give('as', value.as);
    give('name', value.name);
    give('sub', value.sub);
    if (isNew('bar')) give('share', value.bar, { d: d ?? 'long' });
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
    node.kids[0].to(numbersOf(value), ...(d === undefined ? [] : [{ d }]));
  },
};

const PLACES = ['in', 'at', 'x', 'y', 'w', 'h'];
/** What else makes a thing larger or smaller. */
const SIZES = { card: ['card'], words: ['words'], plate: ['runs', 'holds', 'sub'] };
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
  const isMoved = differs(before, value, ...PLACES) || isCarried(step, before, value);
  if (!isMoved && !(SIZES[kind] && differs(before, value, ...SIZES[kind]))) return;
  const at = placeAt(record, node.key, kind === 'card');
  const { film } = rig;
  const isInPlace = !isMoved && kind !== 'plate' && film?.onStage(node);
  const start = Math.max(film?.t ?? 0, node.readyAt);
  if (isInPlace) node.change('box', at, { t: start + HALF_S, d: 0 });
  else node.change('box', at, d === undefined ? {} : { d });
}
