// Where everything on a timeline is. One plan for the whole film: what comes later has its room from the start, so nothing makes way.

import { clamp } from '../../part/index.js';
import { clockTicks, clockWords, isClockTime, placeOf } from '../ruler/places.js';
import { decimalsUpTo, digits, unitOnLine } from '../shared/numbers.js';
import { roundTicks } from '../shared/round-ticks.js';
import { BRACE_PX, SIGN } from './brace.js';
import { barsOf, bracesOf, endsOf, kindOf, lineOf, signsOf, wordsAndHue } from './scenes.js';

export const SCREEN = { w: 1920, h: 1080 };
/** Letters at growth 1. */
export const NAME_STYLE = { size: 60, weight: 700 };
export const BAR_STYLE = { size: 58, weight: 700 };
export const TOP_STYLE = { size: 60, weight: 800 };
export const TICK_STYLE = { size: 52, weight: 600 };
export const FOOT_STYLE = { size: 58, weight: 700 };
const LINE_HEIGHT = 1.1;
/** What stands at the ends of the rows. Three columns and more have smaller letters, so that the axis keeps its room. */
export const endStyle = (columns) => ({ ...NAME_STYLE, size: columns > 2 ? 49 : NAME_STYLE.size });

export const EDGE_PX = 44;
const NAME_GAP_PX = 44;
const END_GAP_PX = 38;
/** From one word over the rows to the next one beside it. */
const TOP_GAP_PX = 36;
export const TOP_PX = 84;
const TICKS_PX = 100;
const FOOT_PX = 120;
/** A line goes so far over its first row and under its last one. */
export const OVER_PX = 24;
const BAR_PX = { most: 116, least: 72 };
/** From bar to bar at the most: few rows stay together. */
const STEP_PX = { left: 230, over: 290 };
/** Free at both ends of the words in a bar. */
export const PAD_PX = 24;

/** The lines of a text. */
export const rowsOf = (text) => String(text ?? '').split('\n');
const widest = (pen, text, style) =>
  Math.max(0, ...rowsOf(text).map((line) => pen.measure(line, style)));

/** Everything that an author wrote in any scene: { key, value, scene, slot }, by its kind. */
function gather(scenes) {
  const all = scenes.flatMap(({ values, slots }, scene) =>
    Object.entries(values).map(([key, value]) => ({
      key,
      value,
      scene,
      slot: slots.get(key),
      kind: kindOf(value),
    })),
  );
  const of = (kind) => all.filter((one) => one.kind === kind);
  return { rows: of('row'), lines: of('line'), foot: of('words') };
}

/** A style of a timeline, as large as its letters are now. */
export const sized = (style, { growth }) => ({ ...style, size: style.size * growth });

/** Letters grow where few rows leave them the room, and get smaller where words would not fit. */
const GROWTH = { most: 1.2, least: 0.7, step: 0.02 };
/** px of the axis at the least: with letters larger than usual, and else. */
const AXIS_PX = { large: 1000, usual: 640 };

/** `options`: { from, to, unit, ticks } as the author wrote them. The letters are as large as there is room for all scenes. */
export function planOf(pen, scenes, options) {
  const all = { ...gather(scenes), scenes };
  const bars = all.rows.flatMap(({ key, value }) => barsOf(key, value));
  const from = placeOf(options.from ?? 0);
  const to = placeOf(options.to ?? Math.max(from + 1, ...bars.map((bar) => bar.to)));
  const isClock = [options.from, options.to].some(isClockTime);
  const isSteps = bars.length > 0 && bars.every(({ isStep }) => isStep);
  const hasNone = isSteps && options.ticks === undefined;
  const ticks = hasNone ? [] : ticksOf(options, { from, to, isClock });
  const steps = bars.filter(({ isStep }) => isStep);
  const names = all.rows.map(({ key, value }) => value.name ?? key);
  const axis = {
    ...{ from, to, isClock, ticks, unit: options.unit },
    names: {
      w: Math.max(0, ...names.map((name) => widest(pen, name, NAME_STYLE))),
      lines: Math.max(1, ...names.map((name) => rowsOf(name).length)),
    },
    // what stands over and under the bars of any row has its room in all of them
    braces: all.rows.some(({ key, value }) => bracesOf(key, value).length) ? BRACE_PX : 0,
    signs: all.rows.some(({ value }) => signsOf(value).length) ? SIGN.px : 0,
    // the widest words of a step
    step: Math.max(0, ...steps.map(({ words }) => pen.measure(words, BAR_STYLE))),
    ends: columnsOf(pen, all.rows),
  };
  const inBars = wordsInBars(pen, all);
  const usual = inBars.filter(fitsAt(planAt(pen, axis, all, 1)));
  for (let growth = GROWTH.most; ; growth -= GROWTH.step) {
    const plan = planAt(pen, axis, all, growth);
    // larger letters send no words out of their bar
    const isLarge = growth <= 1 || usual.every(fitsAt(plan));
    if ((plan.isRoomy && isLarge) || growth < GROWTH.least) return plan;
  }
}

/** The words of the bars: { w, rooms }, the stretches of the bar that no line crosses. */
const wordsInBars = (pen, { rows, lines }) =>
  rows.flatMap(({ key, value }) => {
    const walls = lines
      .map((one) => lineOf(one.key, one.value))
      .filter((line) => !line.rows || line.rows.includes(key))
      .flatMap(({ at, cut, hits }) => (hits ? [at, cut] : [at]));
    return barsOf(key, value)
      .filter(({ words, isStep }) => words && !isStep)
      .map(({ from, to, words }) => {
        const ends = [from, ...walls.filter((v) => v > from && v < to).sort((a, b) => a - b), to];
        return {
          w: pen.measure(words, BAR_STYLE),
          rooms: ends.slice(1).map((end, i) => [ends[i], end]),
        };
      });
  });

const fitsAt =
  ({ x, growth }) =>
  ({ w, rooms }) =>
    rooms.some(([a, b]) => x(b) - x(a) >= w * growth + 2 * PAD_PX + 4);

/** Between two steps. */
export const STEP_GAP_PX = 12;

function planAt(pen, axis, all, growth) {
  const { from, to, names, step } = axis;
  const right =
    SCREEN.w - EDGE_PX - 16 - axis.ends.reduce((sum, { w }) => sum + w * growth + END_GAP_PX, 0);
  const beside = EDGE_PX + names.w * growth + NAME_GAP_PX;
  const need = step ? step * growth + PAD_PX + STEP_GAP_PX : 0;
  // the names stand over their rows where the words of the steps have no room beside them
  const isOver = need > 0 && (right - beside) / (to - from) < need;
  const left = isOver ? EDGE_PX : beside;
  const columns = [];
  let at = right + END_GAP_PX;
  for (const { title, w } of axis.ends) {
    columns.push({ title, w: w * growth, x: at });
    at += w * growth + END_GAP_PX;
  }
  const x = (v) => left + ((v - from) / (to - from)) * (right - left);
  const plan = { ...axis, growth, left, right, x, isOver, columns };
  const isHigh = planHeights(pen, plan, all);
  const least = growth > 1 ? AXIS_PX.large : AXIS_PX.usual;
  plan.isRoomy = isHigh && right - left >= least && (right - left) / (to - from) >= need;
  return plan;
}

/** The heights of everything; whether the rows have the room that they ask for. */
function planHeights(pen, plan, { rows, lines, foot, scenes }) {
  const { isOver, growth: g } = plan;
  const count = Math.max(1, ...rows.map(({ slot }) => slot + 1));
  const levels = levelsOf(pen, plan, { lines, scenes });
  const top = 24 + levels.high * TOP_PX * g;
  const low = ((plan.ticks.length ? TICKS_PX : 0) + (foot.length ? FOOT_PX : 0)) * g;
  const free = SCREEN.h - top - low - 30;
  const step = Math.min(
    free / count,
    ((isOver ? STEP_PX.over : STEP_PX.left) + plan.braces + plan.signs) * g,
  );
  const over = (isOver ? (40 + NAME_STYLE.size) * g : 0) + plan.braces * g;
  const under = plan.signs * g;
  // what a row asks for beside its bar: the way of a line over and under it, or the words of a line that begins there
  const gap = over + under + 2 * OVER_PX + (levels.between ? TOP_STYLE.size * g : -4);
  const high = clamp(step - gap, BAR_PX.least * g, BAR_PX.most * g);
  const written = isOver ? 0 : plan.names.lines * NAME_STYLE.size * g * LINE_HEIGHT + 18;
  const first = top + (free - step * count) / 2;
  Object.assign(plan, { count, step, high, levels });
  plan.middle = (slot) => first + step * (slot + 0.5) + (over - under) / 2;
  plan.rowAt = (slot) => first + step * slot;
  plan.topAt = (level) => first + 6 - (level + 0.5) * TOP_PX * g;
  plan.axisAt = first + step * count + 12;
  plan.wordsAt = SCREEN.h - 72 * g;
  return step >= gap + BAR_PX.least * g && step >= written;
}

/** The titles and words at the ends of the rows, column by column in the order in which they are written. */
function columnsOf(pen, rows) {
  const columns = new Map();
  const titles = new Set(rows.flatMap(({ value }) => Object.keys(endsOf(value.end))));
  const style = endStyle(titles.size);
  for (const { value } of rows)
    for (const [title, given] of Object.entries(endsOf(value.end))) {
      const [words] = wordsAndHue(given);
      const w = Math.max(
        columns.get(title)?.w ?? widest(pen, title, style),
        widest(pen, words, style),
      );
      columns.set(title, { title, w });
    }
  return [...columns.values()];
}

/**
 * Over the rows: the name of each line, the words of the time it leaves, and the titles of the ends. What is ever
 * there together does not lie on each other: it moves aside as long as it still stands over its line, or goes one
 * level up. `between`: some line begins at a later row, and has its name there.
 */
function levelsOf(pen, plan, { lines, scenes }) {
  const words = new Map();
  const add = (id, scene, given) => {
    const one = words.get(id) ?? { id, ...given, scenes: new Set() };
    one.w = Math.max(one.w, given.w);
    one.scenes.add(scene);
    words.set(id, one);
  };
  let between = false;
  for (const { key, value, scene } of lines) {
    const line = lineOf(key, value);
    const { slots } = scenes[scene];
    const start = line.rows ? Math.min(...line.rows.map((row) => slots.get(row) ?? 0)) : 0;
    const px = value.state === 'no' ? SIGN_PX * plan.growth : 0;
    if (start > 0 && line.name) between = true;
    if (line.name)
      add(placeId(key, start, line.name), scene, {
        key,
        start,
        at: plan.x(line.at),
        w: pen.measure(line.name, sized(TOP_STYLE, plan)) + px,
      });
    if (line.words) {
      const [a, b] = [plan.x(line.at), Math.min(plan.right, plan.x(line.cut))];
      add(placeId(key, start, line.words, true), scene, {
        key,
        start,
        at: (a + b) / 2,
        w: pen.measure(line.words, sized(TOP_STYLE, plan)),
        isRoom: true,
      });
    }
  }
  const scenesWith = scenes.map(({ values }) => Object.values(values));
  const places = new Map();
  const taken = [];
  for (const { title, x, w } of plan.columns) {
    if (!title) continue;
    const there = new Set(
      scenesWith.flatMap((values, i) =>
        values.some((value) => title in endsOf(value.end)) ? [i] : [],
      ),
    );
    taken.push({ x, w, level: 0, start: 0, scenes: there });
  }
  for (const one of [...words.values()].sort((a, b) => a.start - b.start || a.at - b.at)) {
    const place = placeFor(one, taken, one.start ? plan.left - 6 : EDGE_PX);
    taken.push({ ...place, w: one.w, start: one.start, scenes: one.scenes });
    places.set(one.id, place);
  }
  const high = Math.max(0, ...taken.filter(({ start }) => !start).map(({ level }) => level + 1));
  return { places, high, between };
}

/** What a line is called may change, and each of its names has a place of its own. */
export const placeId = (key, start, words, isRoom = false) =>
  JSON.stringify([key, start, isRoom, words]);

/** The room of the cross before the name of a line. */
export const SIGN_PX = 84;

/** `left`: no farther to the left, where the names of the rows stand. */
function placeFor({ at, w, start, scenes, isRoom }, taken, left) {
  const inScreen = (x) => clamp(x, left, Math.max(left, SCREEN.w - EDGE_PX - w));
  const wanted = inScreen(at - w / 2);
  for (let level = 0; ; level++) {
    const others = taken.filter(
      (one) =>
        one.level === level && one.start === start && [...one.scenes].some((i) => scenes.has(i)),
    );
    const isFree = (x) =>
      others.every((one) => x >= one.x + one.w + TOP_GAP_PX || x + w + TOP_GAP_PX <= one.x);
    const beside = others.flatMap((one) => [one.x + one.w + TOP_GAP_PX, one.x - TOP_GAP_PX - w]);
    // the words of a stretch may stand beside it, for they have its colour; a name has to touch its line
    const isNear = (x) =>
      isRoom ? Math.abs(x - wanted) < w * 1.5 : x <= at + 4 && x + w >= at - 4;
    const x = [wanted, ...beside.sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted))].find(
      (place) => place === inScreen(place) && isFree(place) && isNear(place),
    );
    if (x !== undefined) return { x, level };
    if (level > 3) return { x: wanted, level };
  }
}

/** [[place, words], ...] under the rows. */
function ticksOf({ ticks }, { from, to, isClock }) {
  const said = (v) => [v, momentOf({ isClock }, v)];
  if (ticks === false) return [];
  if (Array.isArray(ticks)) return ticks.map((v) => said(placeOf(v)));
  if (ticks)
    return Object.entries(ticks)
      .map(([key, words]) => [isClockTime(key) ? placeOf(key) : Number(key), String(words)])
      .sort((a, b) => a[0] - b[0]);
  return (isClock ? clockTicks(from, to) : roundTicks(from, to)).map(said);
}

/** How a moment is written. */
export const momentOf = ({ isClock }, v) =>
  isClock ? clockWords(v) : digits(v, decimalsUpTo(4, v));

/** The words under the axis: [{ at, words, tail }], the unit behind the last one. */
export function ticksWithUnit({ ticks, unit }) {
  const { before, behind } = unitOnLine(unit);
  return ticks.map(([at, words], i) => ({
    at,
    words: /^[−\d.,]+$/.test(words) ? before + words : words,
    tail: i === ticks.length - 1 && /^[−\d.,]+$/.test(words) ? behind : '',
  }));
}
