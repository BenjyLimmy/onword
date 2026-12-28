// What can be said of a timeline: the next scene, and the case that starts again.

import { heardAt, knownSound, linear, rig } from '../../part/index.js';
import { knownStart } from '../custom/jump.js';
import { axis } from './axis.js';
import { brace } from './brace.js';
import { foot, line, room, stretchesOf, title } from './line.js';
import { bar, end, row } from './row.js';
import {
  barsOf,
  bracesOf,
  endsOf,
  kindOf,
  lineOf,
  sceneAfter,
  signsOf,
  wordsAndHue,
} from './scenes.js';

const JUMP_S = 0.35;
/** A line falls, and then what it does to the bars is seen. */
const FALL_S = 0.5;
/** The least time that runs, and what is left for that which comes when it is there. */
const RUN_S = 0.6;
const AFTER_S = 0.5;

/** The first scene. */
export function begin(timeline, things) {
  timeline.isFirst = true;
  const scene = sceneAfter(timeline, { values: {} }, things);
  timeline.isFirst = false;
  const under = Object.assign(axis(), { timeline, isAxis: true, maker: timeline, changes: ALWAYS });
  timeline.setKids([under]);
  enter(timeline, scene, { isAnew: true });
}

export const timelineVerbs = {
  to(patch, { d, sound } = {}) {
    const { film } = rig;
    const name = sound === false ? undefined : knownSound(sound);
    const scene = sceneAfter(this, this.scenes.at(-1), patch);
    const isSeen = film?.onStage(this) && !film.still;
    film?.noteIfUnseen(this, d);
    const from = isSeen ? Math.max(film.t, this.readyAt) : 0;
    const until = enter(this, scene, { d, isQuiet: sound !== undefined });
    if (isSeen && name)
      for (const at of heardAt(name, from, until - from)) film.namedSound(name, at);
    return this;
  },
  /** The first scene again with this patch, or the last one: from 'here'. */
  jump(patch, { from } = {}) {
    const isHere = knownStart(from, this) === 'here';
    const scene = sceneAfter(this, isHere ? this.scenes.at(-1) : this.scenes[0], patch);
    enter(this, scene, { isAnew: true });
    return this;
  },
  reset() {
    return this.jump({});
  },
};

const isSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Everything goes over into the next scene. Where the time runs, that comes first; what is new at a
 * line or at an end is there when the time is. Gives when it is over.
 */
function enter(timeline, scene, { isAnew = false, d, isQuiet = false }) {
  const { film } = rig;
  const before = timeline.scenes.at(-1)?.values ?? {};
  timeline.scenes.push(scene);
  const isSeen = !!film?.onStage(timeline) && !film.still && timeline.scenes.length > 1;
  const step = { timeline, before, scene, isAnew, isSeen, d, isQuiet };
  const runs = Object.keys(scene.values).some((key) => isLater(before[key], scene.values[key]));
  const waits = isSeen && !isAnew && runs && comesAfter(before, scene.values);
  if (!waits) {
    const t = film ? Math.max(film.t, timeline.readyAt) : 0;
    changeRows(step);
    changeWords(step);
    return t + (d ?? (isAnew || !isSeen ? JUMP_S : film.untilNext(t)));
  }
  const seconds = d ?? Math.max(RUN_S, film.untilNext(film.t) - AFTER_S);
  timeline.journey(seconds, (_t, long) => changeRows({ ...step, d: long }), 'the time');
  const { t } = film;
  changeWords({ ...step, d: undefined });
  return t;
}

/** Whether the time of a row goes on. */
const isLater = (was, is) => was && kindOf(is) === 'row' && is.now !== was.now;

/** Whether something new is written at a line or at an end. */
const comesAfter = (before, values) =>
  Object.entries(values).some(([key, value]) =>
    kindOf(value) === 'row' ? !isSame(value.end, before[key]?.end) : !before[key],
  );

const isKind = (value, kind) => !!value && kindOf(value) === kind;

/**
 * What of this kind goes, stays and comes from one scene to the next, as names. In a jump what is another one goes and comes, so that nothing flies back.
 */
function turnover({ before, scene, isAnew }, kind) {
  const names = [...new Set([...Object.keys(before), ...Object.keys(scene.values)])];
  const [had, has] = [before, scene.values].map((values) => (name) => isKind(values[name], kind));
  const isOther = (name) => isAnew && !isSame(before[name], scene.values[name]);
  return {
    gone: names.filter((name) => had(name) && (!has(name) || isOther(name))),
    stay: names.filter((name) => had(name) && has(name) && !isOther(name)),
    fresh: names.filter((name) => has(name) && (!had(name) || isOther(name))),
  };
}

/** The rows and their bars, and what is known already of the lines. */
function changeRows(step) {
  const { timeline, before, scene, isAnew, isSeen } = step;
  const { things } = timeline;
  const names = turnover(step, 'row');
  const gone = names.gone.map((name) => things.get(name));
  for (const name of names.gone) things.delete(name);
  for (const name of names.stay)
    changeRow(step, things.get(name), before[name], scene.values[name]);
  const fresh = names.fresh.map((name) => makeRow(step, name, scene.values[name]));
  for (const node of fresh) things.set(node.key, node);
  put(timeline, { gone, fresh });
  if (isSeen && !isAnew) for (const node of fresh) grow(step, barsIn(node));
  if (isAnew) return;
  const lines = turnover(step, 'line');
  for (const name of lines.gone) things.get(name).change('hit', 0);
  const made = [];
  const left = [];
  for (const name of lines.stay)
    changeLine(step, things.get(name), [before[name], scene.values[name]], { made, left });
  putLines(step, { gone: left, fresh: made });
}

const barsIn = (node) => node.kids.filter((kid) => kid.def === bar.def);

/** Bars that come grow out of their beginning, one after the other as they stand on the axis. */
function grow({ d }, bars) {
  if (!bars.length) return;
  const spans = bars.map(({ tracks }) => [tracks.from.first, tracks.to.first]);
  const start = Math.min(...spans.flat());
  const all = Math.max(...spans.flat()) - start;
  const { film } = rig;
  const t = Math.max(film.t, bars[0].readyAt);
  const lasts = d ?? film.untilNext(t);
  for (const [i, one] of bars.entries()) {
    const [from, to] = spans[i];
    one.tracks.grown.first = 0;
    one.change('grown', 1, {
      t: t + (lasts * (from - start)) / all,
      d: (lasts * (to - from)) / all,
      ...(bars.length > 1 && { ease: linear }),
    });
  }
}

function makeRow({ timeline }, key, value) {
  const node = row(value.name ?? key);
  Object.assign(node, { timeline, key, slot: undefined, lines: new Set(), maker: timeline });
  node.slot = timeline.scenes.at(-1).slots.get(key);
  node.tracks.now.first = value.now;
  node.tracks.signs.first = signsOf(value);
  node.members.first = [
    ...barsOf(key, value).map((one) => makeBar(node, one)),
    ...bracesOf(key, value).map((one) => makeBrace(node, one)),
    ...makeEnds(node, value),
  ];
  for (const kid of node.members.first) node.ever.add(kid);
  return node;
}

function makeBar(node, { from, to, words, as, ahead, isStep = false }) {
  const one = bar(from, to, words, { as });
  Object.assign(one.tracks.ahead, { first: ahead });
  Object.assign(one.tracks.isStep, { first: isStep });
  one.maker = node;
  return one;
}

const makeBrace = (node, { from, to, words, as }) =>
  Object.assign(brace(from, to, words, { as }), { maker: node });

/** A brace goes on to another stretch; what is over goes, and what is new comes. */
function changeMarks(node, was, is, d) {
  if (!isSame(was.signs, is.signs)) node.change('signs', signsOf(is));
  if (isSame(was.brace, is.brace)) return;
  const old = node.kids.filter((kid) => kid.def === brace.def);
  const now = bracesOf(node.key, is);
  for (const [i, { from, to, words, as }] of now.slice(0, old.length).entries()) {
    old[i].change('from', from, seconds(d));
    old[i].change('to', to, seconds(d));
    old[i].change('words', words);
    old[i].change('as', as ?? null);
  }
  if (now.length === old.length) return;
  const fresh = now.slice(old.length).map((one) => makeBrace(node, one));
  const gone = old.slice(now.length);
  node.setKids([...node.kids.filter((kid) => !gone.includes(kid)), ...fresh]);
}

const makeEnds = (node, value) =>
  Object.entries(endsOf(value.end)).map(([column, given]) => makeEnd(node, column, given));

function makeEnd(node, column, given) {
  const [words, as] = wordsAndHue(given);
  const one = end(words, { as });
  return Object.assign(one, { column, key: column, maker: node });
}

function changeRow(step, node, was, is) {
  const { d } = step;
  if (is.now !== was.now) node.change('now', is.now, { d: d ?? 'long', ease: linear });
  if ((is.name ?? node.key) !== (was.name ?? node.key))
    node.change('name', is.name ?? node.key, seconds(d));
  changeMarks(node, was, is, d);
  if (isSame(was.bars, is.bars)) return;
  const [old, now] = [barsIn(node), barsOf(node.key, is)];
  for (const [i, value] of now.slice(0, old.length).entries()) changeBar(old[i], value, d);
  const fresh = now.slice(old.length).map((value) => makeBar(node, value));
  const gone = old.slice(now.length);
  if (!fresh.length && !gone.length) return;
  const others = node.kids.filter((kid) => !old.includes(kid));
  node.setKids([...old.slice(0, now.length), ...fresh, ...others]);
  if (step.isSeen) grow(step, fresh);
}

const seconds = (d) => (d === undefined ? {} : { d });

function changeBar(node, { from, to, words, as, ahead, isStep = false }, d) {
  node.change('from', from, seconds(d));
  node.change('to', to, seconds(d));
  node.change('words', words);
  if ((node.tracks.as.target() ?? null) !== (as ?? null)) node.change('as', as ?? null);
  node.change('ahead', ahead);
  node.change('isStep', isStep);
}

/** What comes when the time is there: lines that are new, the ends of the rows and the words at the foot. */
function changeWords(step) {
  const { timeline, before, scene, isAnew } = step;
  const { things } = timeline;
  for (const [key, value] of Object.entries(scene.values)) {
    const node = things.get(key);
    if (kindOf(value) !== 'row' || !before[key] || isSame(before[key].end, value.end)) continue;
    if (!isAnew) changeEnds(node, before[key], value, step.d);
  }
  changeLines(step);
  changeTitles(step);
  changeFoot(step);
}

function changeEnds(node, was, is, d) {
  const [old, now] = [endsOf(was.end), endsOf(is.end)];
  const ends = node.kids.filter((kid) => kid.def === end.def);
  const gone = ends.filter(({ column }) => !(column in now));
  const fresh = Object.keys(now)
    .filter((column) => !(column in old))
    .map((column) => makeEnd(node, column, now[column]));
  for (const one of ends) {
    if (gone.includes(one) || isSame(old[one.column], now[one.column])) continue;
    const [words, as] = wordsAndHue(now[one.column]);
    one.change('words', words, seconds(d));
    one.change('as', as ?? null, seconds(d));
  }
  if (gone.length || fresh.length)
    node.setKids([...node.kids.filter((kid) => !gone.includes(kid)), ...fresh]);
}

/** The lines that go, and those that are new. */
function changeLines(step) {
  const { timeline, scene } = step;
  const { things } = timeline;
  const names = turnover(step, 'line');
  const gone = names.gone
    .flatMap((name) => [things.get(name), things.get(name).room])
    .filter(Boolean);
  for (const name of names.gone)
    if (!scene.values[name] || names.fresh.includes(name)) things.delete(name);
  const fresh = names.fresh.flatMap((name) => makeLine(step, name, scene.values[name]));
  putLines(step, { gone, fresh });
}

function putLines(step, { gone, fresh }) {
  if (gone.length || fresh.length) put(step.timeline, { gone, fresh });
  for (const node of fresh) comes(step, node);
  // every row knows the lines that ever cross it
  const { timeline, scene } = step;
  for (const [key, node] of timeline.things)
    if (node.isLine && scene.values[key])
      for (const name of rowsCrossed(scene, key)) timeline.things.get(name)?.lines.add(node);
}

const rowsCrossed = ({ values, slots }, key) =>
  values[key].rows ? [values[key].rows].flat() : slots.keys();

/** Which rows a line crosses, for its drawing. */
const crossingOf = ({ slots }, { rows }) => ({ through: stretchesOf(rows, slots), isWhole: !rows });

function makeLine({ timeline, scene }, key, value) {
  const given = lineOf(key, value);
  const node = line(given.name, { as: value.as, state: value.state });
  give(node, {
    ...crossingOf(scene, given),
    at: given.at,
    cut: given.cut,
    again: !!given.again,
    hits: given.hits,
    word: wordOf(given),
    hit: given.hits ? 1 : 0,
  });
  Object.assign(node, { timeline, key, isLine: true, maker: timeline });
  timeline.things.set(key, node);
  return given.hasRoom ? [makeRoom(scene, node, given), node] : [node];
}

const wordOf = ({ again }) => (typeof again === 'string' ? again : '');

function give(node, first) {
  for (const [name, value] of Object.entries(first)) node.tracks[name].first = value;
}

function makeRoom(scene, node, given) {
  const { timeline, key } = node;
  node.room = room(given.words, { as: given.hue });
  give(node.room, { ...crossingOf(scene, given), from: given.at, to: given.cut });
  return Object.assign(node.room, { timeline, key, maker: timeline, isRoom: true });
}

/** A line falls, and what it does is seen after that. */
function comes({ isSeen, isAnew, isQuiet, d }, node) {
  if (!isSeen) return;
  const { film } = rig;
  const t = Math.max(film.t, node.readyAt);
  if (node.isRoom && !isAnew) {
    node.tracks.grown.first = 0;
    node.change('grown', 1, { d: d ?? 'long', ease: linear });
  }
  if (!node.isLine) return;
  if (node.tracks.hits.first) {
    // the rows know it before it is there
    node.tracks.hit.first = 0;
    node.change('hit', 1, isAnew ? { t, d: 0 } : { t: t + FALL_S });
  }
  if (node.tracks.state.first === 'no' && !isQuiet) film.namedSound('no', t + FALL_S / 2);
}

const giveNew = (node, name, was, is, how) => {
  if (!isSame(was ?? null, is ?? null)) node.change(name, is ?? null, how);
};

function changeLine(step, node, [was, is], { made, left }) {
  const { scene, d } = step;
  const [old, now] = [lineOf(node.key, was), lineOf(node.key, is)];
  const crosses = crossingOf(scene, now);
  for (const one of [node, node.room].filter(Boolean))
    for (const [name, value] of Object.entries(crosses))
      giveNew(one, name, one.tracks[name].target(), value);
  giveNew(node, 'at', old.at, now.at, seconds(d));
  giveNew(node, 'cut', old.cut, now.cut, { d: 0 });
  giveNew(node, 'name', old.name, now.name);
  giveNew(node, 'as', was.as, is.as);
  giveNew(node, 'state', was.state, is.state);
  changeHit(node, old, now);
  changeRoom(step, node, [old, now], { made, left });
}

/** What it does to the bars; when that is taken back, how it was is kept while it goes. */
function changeHit(node, old, now) {
  if (now.hits) {
    giveNew(node, 'again', !!old.again, !!now.again);
    giveNew(node, 'word', wordOf(old), wordOf(now));
    giveNew(node, 'hits', old.hits, true);
  }
  giveNew(node, 'hit', old.hits ? 1 : 0, now.hits ? 1 : 0);
}

function changeRoom({ scene, d }, node, [old, now], { made, left }) {
  if (now.hasRoom && !old.hasRoom) made.push(makeRoom(scene, node, now));
  else if (!now.hasRoom && old.hasRoom) left.push(node.room);
  else if (now.hasRoom) {
    const how = { d: d ?? 'long', ease: linear };
    giveNew(node.room, 'from', old.at, now.at, how);
    giveNew(node.room, 'to', old.cut, now.cut, how);
    giveNew(node.room, 'text', old.words, now.words);
    giveNew(node.room, 'as', old.hue, now.hue);
  }
}

/** A title stands over the ends as long as some row has one there. */
function changeTitles({ timeline, scene }) {
  const wanted = new Set(
    Object.values(scene.values)
      .flatMap((value) => Object.keys(endsOf(value.end)))
      .filter(Boolean),
  );
  const old = timeline.kids.filter((kid) => kid.isTitle);
  const gone = old.filter((kid) => !wanted.has(kid.text));
  const fresh = [...wanted]
    .filter((text) => !old.some((kid) => kid.text === text))
    .map((text) =>
      Object.assign(title(text), { timeline, isTitle: true, maker: timeline, changes: ALWAYS }),
    );
  if (gone.length || fresh.length) put(timeline, { gone, fresh });
}

function changeFoot(step) {
  const { timeline, before, scene, d } = step;
  const { things } = timeline;
  const names = turnover(step, 'words');
  const gone = names.gone.map((name) => things.get(name));
  for (const name of names.gone)
    if (!scene.values[name] || names.fresh.includes(name)) things.delete(name);
  const fresh = names.fresh.map((name) => {
    const { words, as } = scene.values[name];
    const node = Object.assign(foot(words, { as }), { timeline, key: name, maker: timeline });
    things.set(name, node);
    return node;
  });
  for (const name of names.stay) {
    giveNew(things.get(name), 'text', before[name].words, scene.values[name].words, seconds(d));
    giveNew(things.get(name), 'as', before[name].as, scene.values[name].as, seconds(d));
  }
  if (gone.length || fresh.length) put(timeline, { gone, fresh });
}

/** What every row is read by does not go pale with the other rows: it counts as changing. */
const ALWAYS = [[-Infinity, Infinity]];

const layerOf = ({ isRoom, isLine, isAxis }) => (isRoom || isAxis ? 0 : 1 + !!isLine);

/** What a line leaves lies under the rows, and the line over them. */
function put(timeline, { gone, fresh }) {
  const list = [...timeline.kids.filter((kid) => !gone.includes(kid)), ...fresh].sort(
    (a, b) => layerOf(a) - layerOf(b),
  );
  timeline.setKids(list);
  const all = [...timeline.ever].sort((a, b) => layerOf(a) - layerOf(b));
  timeline.ever.clear();
  for (const kid of all) timeline.ever.add(kid);
}
