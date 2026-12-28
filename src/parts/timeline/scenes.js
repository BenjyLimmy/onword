// The scenes of a timeline: what an author writes of a row, a line and its words, and the next scene out of the last one.

import { isOptions, known, problem } from '../../part/index.js';
import { near, quote } from '../../problems.js';
import { isClockTime, placeOf } from '../ruler/places.js';

const TAKES = {
  row: ['bars', 'name', 'now', 'brace', 'signs', 'end'],
  line: ['line', 'name', 'rows', 'until', 'again', 'over', 'as', 'state'],
  words: ['words', 'as'],
};
const BAR_TAKES = ['as', 'ahead', 'pieces'];
/** The name of the time in a patch: no row is called so. */
const NOW = 'now';

export function kindOf({ line, words }) {
  if (line !== undefined) return 'line';
  return words === undefined ? 'row' : 'words';
}

const isPlace = (v) => typeof v === 'number' || isClockTime(v);
const isBar = (x) => Array.isArray(x) && isPlace(x[0]) && isPlace(x[1]);
/** One step is its words, or its words and how it looks. */
const isStep = (x) =>
  typeof x === 'string' || (Array.isArray(x) && typeof x[0] === 'string' && isOptions(x[1]));

/** The scene after this one: { values, slots, time }. What is wrong in the patch is told, and left out. */
export function sceneAfter(timeline, before, patch) {
  const values = { ...before.values };
  const given = { ...patch };
  const time =
    given[NOW] !== undefined && isTime(timeline, given[NOW]) ? placeOf(given[NOW]) : undefined;
  delete given[NOW];
  const last = time ?? before.time ?? timeline.begins;
  for (const [key, value] of Object.entries(given)) {
    if (value === null) delete values[key];
    else if (isKnown(timeline, key, value, values)) values[key] = merged(key, values[key], value);
  }
  for (const [key, value] of Object.entries(values)) {
    // a row may go, and the line that crossed it stays
    if (kindOf(value) === 'line' && given[key]) tellUnknownRows(timeline, values, key, value);
    if (kindOf(value) !== 'row' || given[key]?.now !== undefined) continue;
    // the time runs for all rows but those that say their own; a row that comes later is where the others are
    const now = time ?? value.now ?? last;
    if (now !== undefined) values[key] = { ...value, now };
  }
  return { values, slots: slotsFor(values, before.slots), time: last };
}

/** A row keeps its place, and a new one gets the first that is free. */
function slotsFor(values, before = new Map()) {
  const rows = Object.keys(values).filter((key) => kindOf(values[key]) === 'row');
  const slots = new Map(rows.filter((key) => before.has(key)).map((key) => [key, before.get(key)]));
  for (const key of rows) {
    if (slots.has(key)) continue;
    const taken = new Set(slots.values());
    let slot = 0;
    while (taken.has(slot)) slot++;
    slots.set(key, slot);
  }
  return slots;
}

function isTime(timeline, time) {
  if (!isPlace(time)) {
    problem(
      `now of ${timeline.title} is ${quote(time)}`,
      "give a moment on its axis: .to({ now: 24 }), or '19:02' where it is a time of day",
    );
    return false;
  }
  if (timeline.begins !== undefined || timeline.isFirst) return true;
  problem(
    `${timeline.title} has no time that runs, so it cannot go to ${quote(time)}`,
    'say where it begins: timeline({ ... }, { now: 0 })',
  );
  return false;
}

/** A row that is new has bars: else its name is written wrong. */
function isKnown(timeline, key, given, values) {
  if (Array.isArray(given)) return true;
  if (!isOptions(given)) {
    problem(
      `${quote(key)} on ${timeline.title} is ${quote(given)}`,
      `write { ${quote(key)}: [2, 6, 'words'] } for a bar, { ${quote(key)}: { line: 4 } } for a line, or null when it goes`,
    );
    return false;
  }
  if (values[key] || given.bars || given.line !== undefined || given.words) return true;
  const names = Object.keys(values);
  problem(
    `${timeline.title} has no ${quote(key)}`,
    names.length
      ? `it has ${near(key, names).map(quote).join(', ')}; a new row says its bars: { bars: [2, 6] }`
      : `a row says its bars: { ${quote(key)}: [2, 6] }`,
  );
  return false;
}

const without = (values) =>
  Object.fromEntries(Object.entries(values).filter(([, x]) => x !== null));

function merged(key, before, given) {
  const patch = Array.isArray(given) ? { bars: given } : given;
  const kind = kindOf({ ...before, ...patch });
  const isOther = before && kindOf(before) !== kind;
  const all = without({ ...(isOther ? {} : before), ...patch });
  if (isOptions(patch.end)) all.end = without({ ...endsOf(before?.end), ...patch.end });
  const value = known(all, TAKES[kind], `${quote(key)}, a ${kind} of a timeline,`);
  if (value.now !== undefined && isPlace(value.now)) value.now = placeOf(value.now);
  if (kind === 'row') {
    tellWrongBars(key, value.bars);
    tellWrongMarks(key, value);
  }
  return value;
}

function tellUnknownRows(timeline, values, key, { rows }) {
  const names = Object.keys(values).filter((name) => kindOf(values[name]) === 'row');
  for (const name of [rows ?? []].flat())
    if (!names.includes(name))
      problem(
        `${quote(key)} crosses ${quote(name)}, and ${timeline.title} has no such row`,
        `it has ${near(String(name), names).map(quote).join(', ')}`,
      );
}

/** What stands at the end of a row, by the title over it: words alone have none. */
export function endsOf(end) {
  if (end === undefined) return {};
  return isOptions(end) ? end : { '': end };
}

/** 'words', or ['words', 'colour']. */
export const wordsAndHue = (given) => (Array.isArray(given) ? given : [given]);

const listOf = (bars) => (isBar(bars) || isStep(bars) ? [bars] : bars);

function tellWrongBars(key, bars) {
  const list = Array.isArray(bars) ? listOf(bars) : [bars];
  const wrong = list.find((x) => !isBar(x) && !isStep(x));
  const isMixed = list.some(isBar) && list.some(isStep);
  if (!list.length || wrong !== undefined || isMixed || bars === undefined)
    problem(
      `the bars of ${quote(key)} are ${quote(bars)}`,
      "write [2, 6, 'words'] for one bar, a list of these for several, or ['a', 'b'] for steps of equal width",
    );
  for (const x of list.filter(isBar))
    if (!(placeOf(x[1]) > placeOf(x[0])))
      problem(
        `a bar of ${quote(key)} goes from ${quote(x[0])} to ${quote(x[1])}`,
        'give the earlier moment first',
      );
  const spans = list
    .filter(isBar)
    .map(([from, to]) => [placeOf(from), placeOf(to)])
    .sort((a, b) => a[0] - b[0]);
  if (spans.some(([from], i) => i && from < spans[i - 1][1] - 1e-6))
    problem(
      `two bars of ${quote(key)} lie on each other`,
      'write what goes on at the same time as two rows',
    );
}

const bracesIn = (brace) => (isBar(brace) ? [brace] : [brace ?? []].flat());

function tellWrongMarks(key, { brace, signs }) {
  if (!bracesIn(brace).every(isBar))
    problem(
      `the brace of ${quote(key)} is ${quote(brace)}`,
      "write brace: [0, 3, 'words'], from one moment to another, or a list of these",
    );
  if (signs !== undefined && !(Array.isArray(signs) && signs.every(isPlace)))
    problem(
      `the signs of ${quote(key)} are ${quote(signs)}`,
      'write the moments at which they come: signs: [0, 1, 2]',
    );
}

/** The braces over a row: { from, to, words, as }. */
export const bracesOf = (key, { brace }) =>
  bracesIn(brace)
    .filter(isBar)
    .map(([from, to, words, how]) => ({
      ...{ from: placeOf(from), to: placeOf(to), words: words ?? '' },
      as: known(how, ['as'], `a brace of ${quote(key)}`).as,
    }));

/** The moments of its signs. */
export const signsOf = ({ signs }) =>
  Array.isArray(signs) ? signs.filter(isPlace).map(placeOf) : [];

/** The bars of a row: { from, to, words, as, ahead, isStep }. */
export function barsOf(key, { bars }) {
  if (!Array.isArray(bars)) return [];
  const list = listOf(bars).filter((x) => isBar(x) || isStep(x));
  return list.flatMap((given, i) => {
    if (isStep(given)) {
      const [words, how] = [given].flat();
      const { as } = known(how, ['as'], `a step of ${quote(key)}`);
      return { from: i, to: i + 1, words, as, ahead: true, isStep: true };
    }
    const [from, to] = [placeOf(given[0]), placeOf(given[1])];
    const words = typeof given[2] === 'string' ? given[2] : '';
    const {
      as,
      ahead = false,
      pieces,
    } = known(given.slice(2).find(isOptions), BAR_TAKES, `a bar of ${quote(key)}`);
    if (!(pieces > 1)) return { from, to, words, as, ahead };
    const long = (to - from) / pieces;
    return Array.from({ length: Math.round(pieces) }, (_, n) => ({
      from: from + n * long,
      to: from + (n + 1) * long,
      words: '',
      as,
      ahead: true,
    }));
  });
}

/** A line: { at, cut, room, words, hue, name, rows, ... }. `room`: from the line to where it cuts, with its words. */
export function lineOf(key, value) {
  const at = placeOf(value.line);
  const [until, words = '', hue] = wordsAndHue(value.until);
  const cut = until === undefined ? at : placeOf(until);
  if (!(cut >= at) || !Number.isFinite(at))
    problem(
      `${quote(key)} is a line at ${quote(value.line)}${until === undefined ? '' : ` until ${quote(until)}`}`,
      "give a moment on the axis, and a later one for until: { line: 24, until: [54, '30 s'] }",
    );
  return {
    at,
    cut,
    words,
    hue,
    hasRoom: until !== undefined,
    name: value.name ?? key,
    rows: value.rows && [value.rows].flat(),
    again: value.again,
    hits: !!(value.again || value.over),
  };
}
