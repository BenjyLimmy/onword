// Verbs of axes that change the window or the unit.
import { clamp, isLive, known, LAST, Node, problem, rig, smooth } from '../../part/index.js';
import { quote } from '../../problems.js';
import { place } from '../shared/place.js';
import { area } from './area.js';
import { isWindow } from './arguments.js';
import { curve } from './curve.js';
import { dot } from './dot.js';
import { level } from './level.js';
import { line } from './line.js';
import { points } from './points.js';
import { span } from './span.js';
import { step } from './step.js';
import { UNIT_CHANGE_S } from './ticks.js';

const isSeen = (axes) => rig.film?.onStage(axes) && !rig.film.still;

/** The props of a piece that hold a number of this axis. */
function numbersOn(piece, name) {
  switch (piece.def) {
    case curve.def:
      return name === 'x' ? ['upTo', 'from', 'to'] : [];
    case level.def:
      return name === 'y' ? ['y'] : [];
    case dot.def:
    case place.def:
      return [name];
    case span.def:
      return piece.now.on === name ? ['from', 'to'] : [];
    case area.def:
      return name === 'x' ? ['a', 'b'] : [];
    default:
      return [];
  }
}

/** A number, or something that gives one, times `by`. */
function scaled(v, by) {
  if (typeof v === 'function') return () => v() * by;
  return v?.isValue ? () => v.now * by : v * by;
}

function scaledCurve(fn, name, by) {
  const isX = name === 'x';
  const knots = fn.knots?.map(([x, y]) => (isX ? [x * by, y] : [x, y * by]));
  return Object.assign(isX ? (x) => fn(x / by) : (x) => fn(x) * by, { isShape: true, knots });
}

/**
 * The end of a line or a step that is given by two
 * numbers; one that is a dot or a place moves by itself.
 */
function scaledPoint(point, name, by) {
  return {
    ...point,
    at: () => {
      const [x, y] = point.at();
      return name === 'x' ? [x * by, y] : [x, y * by];
    },
  };
}

/** Everything a piece holds of this axis is `by` times as large; `change(prop, value)` sets it. */
function rescalePiece(piece, name, by, change) {
  const { tracks } = piece;
  if (piece.def === curve.def) change('fn', scaledCurve(tracks.fn.target(), name, by));
  for (const prop of numbersOn(piece, name)) {
    const v = tracks[prop].target();
    if (v !== undefined) change(prop, scaled(v, by));
  }
  if (piece.def === line.def || piece.def === step.def) {
    for (const end of ['p', 'q']) {
      const point = tracks[end].target();
      if (!point.node?.def) change(end, scaledPoint(point, name, by));
    }
  }
  if (piece.def === points.def) {
    const nth = name === 'x' ? 0 : 1;
    change(
      'data',
      tracks.data.target().map((v, i) => (i % 3 === nth ? v * by : v)),
    );
  }
}

/**
 * { xTimes, xUnit, xLabel }: the new unit and name come when the numbers of the old unit have gone.
 */
function changeUnit(axes, name, { times, unit, label }) {
  const { film } = rig;
  const turns = isSeen(axes);
  const t = film?.t;
  rescaleAxis(axes, name, times);
  if (turns) film.t = t + UNIT_CHANGE_S;
  if (unit !== undefined) axes.change(`${name}Unit`, unit);
  if (label !== undefined) axes.change(`${name}Label`, label);
  if (turns) film.t = t;
}

export const windowVerbs = {
  /** Shows another window, while the words about it are said or in `d` seconds. */
  to(props, options) {
    const { d = 'long' } = known(options, ['d'], 'axes.to()');
    return changeWindow(this, props, d);
  },
  set(props) {
    return changeWindow(this, props, LAST.camera);
  },
};

/** Goes to another window or unit in `d` seconds. */
function changeWindow(axes, props, d) {
  const rest = { ...props };
  const take = (key) => {
    const value = rest[key];
    delete rest[key];
    return value;
  };
  for (const name of ['x', 'y']) {
    if (`${name}Times` in rest) {
      changeUnit(axes, name, {
        times: take(`${name}Times`),
        unit: take(`${name}Unit`),
        label: take(`${name}Label`),
      });
    }
  }
  for (const name of ['x', 'y']) {
    if (!(name in rest)) continue;
    const range = take(name);
    if (!isWindow(range)) {
      problem(`${name}: ${quote(range)} is not a window`, `write ${name}: [0, 6]`);
    } else if (name === 'x') {
      showWindow(axes, range, null, d);
    } else {
      showWindow(axes, null, range, d);
    }
  }
  return Node.prototype.set.call(axes, rest);
}

const widthOf = ([from, to]) => to - from;
const middleOf = ([from, to]) => (from + to) / 2;

/** How many times larger, when the author does not say it: a step is then a third of the plot. */
function timesFor(target, home) {
  const size = target.def.counts?.call(target);
  if (!size?.x) return 4;
  return clamp(widthOf(home.x) / (3 * Math.abs(size.x)), 1.5, 100);
}

/**
 * `zoom(dot, 20)` narrows the window round something that
 * lies on the axes, `zoom()` returns to the window it was.
 */
export function zoomWindow(target, times) {
  const { wide, x, y } = this.now;
  if (!target) {
    if (wide) {
      showWindow(this, wide.x, wide.y);
      this.change('wide', undefined);
    }
    return;
  }
  if (times !== undefined && !(times > 0)) {
    problem(
      `zoom(..., ${quote(times)}) needs a number above 0`,
      'write how many times larger: zoom(dot, 20)',
    );
    return;
  }
  let on = target;
  while (on && !on.def.placeNow) on = on.home?.parent ?? on.maker;
  const home = wide ?? { x, y };
  const point = on?.def.placeNow.call(on) ?? [middleOf(x), middleOf(y)];
  const larger = times ?? timesFor(target, home);
  if (!wide) this.change('wide', home);
  // the point stays where it is on screen, unless that is at the edge
  const narrowed = (now, whole, v) => {
    const width = widthOf(whole) / larger;
    const from = v - clamp((v - now[0]) / widthOf(now), 0.2, 0.8) * width;
    return [from, from + width];
  };
  showWindow(this, narrowed(x, home.x, point[0]), narrowed(y, home.y, point[1]));
}

/**
 * The same picture told in another unit: every x or y there
 * is times this; nothing moves, only the numbers change.
 */
function rescaleAxis(axes, name, by) {
  const { film } = rig;
  if (!(by > 0) || !Number.isFinite(by)) {
    problem(
      `${name}Times: ${quote(by)} is not a factor`,
      `write ax.to({ ${name}Times: 60, ${name}Unit: 's' })`,
    );
    return;
  }
  if (isLive(axes.tracks[name].target())) {
    problem(
      `${name}Times cannot follow a window that follows a value`,
      'give the window as two numbers',
    );
    return;
  }
  const turns = isSeen(axes);
  const start = film?.t;
  const at = turns ? start + UNIT_CHANGE_S : start;
  const change = (node) => (prop, v) => node.change(prop, v, { d: 0, known: true });
  const larger = (range) => range.map((v) => v * by);
  const { wide } = axes.now;
  if (turns) film.t = at;
  change(axes)(name, larger(axes.now[name]));
  if (wide) change(axes)('wide', { ...wide, [name]: larger(wide[name]) });
  for (const piece of axes.kids) rescalePiece(piece, name, by, change(piece));
  if (turns) {
    film.t = start;
    axes.unitChanges ??= [];
    axes.unitChanges.push({ t: at, name, film });
    film.note(axes, start, 2 * UNIT_CHANGE_S, 'change');
  }
  axes.tickFacts = undefined;
}

/**
 * Another window. Its width changes by equal ratios
 * in equal times, so that a zoom of 20 has one speed.
 */
function showWindow(axes, x, y, d = LAST.camera) {
  for (const [name, to] of Object.entries({ x, y })) {
    if (!to) continue;
    const from = axes.now[name];
    const ratio = Array.isArray(to) ? (to[1] - to[0]) / (from[1] - from[0]) : 1;
    const ease = (p) => (ratio ** smooth(p) - 1) / (ratio - 1);
    axes.change(name, to, { d, ease: Math.abs(ratio - 1) < 1e-6 ? smooth : ease });
  }
}
