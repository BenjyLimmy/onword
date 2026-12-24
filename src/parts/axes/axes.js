// The part `axes`: a window on two quantities. Curves, dots, lines,
// steps and areas live in it; each reads the others at every frame.
import { clamp, lastOptions, part, problem } from '../../part/index.js';
import { quote } from '../../problems.js';
import { readerOf } from '../shared/numbers.js';
import { place } from '../shared/place.js';
import { numeric } from '../shared/plot.js';
import { checkInside, isWindow } from './arguments.js';
import { lastCurve } from './ends.js';
import { CURVE_OPTIONS, LOOK_OPTIONS } from './piece.js';
import { pieceVerbs } from './piece-verbs.js';
import { marginsOf, marksShown, ticksOf, tickVerbs } from './tick-verbs.js';
import { formatTick, TICK_PX, withName } from './ticks.js';
import { windowVerbs, zoomWindow } from './window-verbs.js';
import { placeWords } from './word-places.js';

const SIZES = { s: [640, 460], m: [900, 640], l: [1200, 760], xl: [1500, 828] };
const NAME_STYLE = { size: 's', weight: 600 };
const TICK_STYLE = { size: TICK_PX, weight: 500, fill: 'muted' };

function axesSize(pen, s) {
  const [w, h] = SIZES[s.size] ?? SIZES.m;
  const { left, right } = marginsOf(this, pen);
  const words = Math.max(
    pen.measure(withName(s.xLabel, s.xUnit), NAME_STYLE),
    pen.measure(withName(s.yLabel, s.yUnit), NAME_STYLE),
  );
  const least = Math.max(420, words + 8 + (s.xLabel ? left : 0) + right);
  return {
    w: Math.max(w, least),
    h,
    min: [Math.min(least, w), Math.min(320, h)],
    max: [1728, 888],
  };
}

/**
 * The numbers of both axes, with a line of the grid at those of y and a short stroke at those of x.
 */
function drawTicks(pen, axes, s) {
  const { x0, x1, y0 } = s;
  const yMarks = marksShown(axes, s, 'y');
  for (const { words, at, a, inside } of yMarks) {
    pen.group({ alpha: a }, () => {
      if (inside && Math.abs(at - y0) > 2) {
        pen.line(x0, at, x1, at, { stroke: 'line', width: 'hair', cap: 'flat' });
      }
      pen.text(words, x0 - 20, at, { ...TICK_STYLE, align: 'right' });
    });
  }
  // the same nought twice in one corner is one too many
  const zero = yMarks.find((mark) => mark.v === 0)?.words;
  const apart = Math.max(Math.abs(s.toX(0) - x0), Math.abs(s.toY(0) - y0));
  for (const { v, words, at, a, inside } of marksShown(axes, s, 'x')) {
    pen.group({ alpha: a }, () => {
      if (inside && at > x0 + 2) {
        pen.line(at, y0, at, y0 + 12, { stroke: 'faint', width: 'thin', cap: 'flat' });
      }
      pen.group({ alpha: v === 0 && words === zero ? clamp(apart / 40) : 1 }, () =>
        pen.text(words, at, y0 + 38, { ...TICK_STYLE, align: 'center' }),
      );
    });
  }
}

/** The lines at 0, where 0 lies inside the window. */
function drawZeroLines(pen, { x0, x1, y0, y1, toX, toY }) {
  const x = toX(0);
  const y = toY(0);
  const style = { stroke: 'faint', width: 'thin', cap: 'flat' };
  const fromEdge = (px) => clamp(px / 12);
  pen.group({ alpha: fromEdge(Math.min(y - y1, y0 - y)) }, () => pen.line(x0, y, x1, y, style));
  pen.group({ alpha: fromEdge(Math.min(x - x0, x1 - x)) }, () => pen.line(x, y1, x, y0, style));
}

function drawAxes(pen, s) {
  const { x0, x1, y0, y1 } = s;
  drawTicks(pen, this, s);
  const ground = [
    [x0, y0],
    [x1, y0],
  ];
  const isGround = s.frame === 'ground';
  if (!isGround) drawZeroLines(pen, s);
  pen.poly(isGround ? ground : [[x0, y1 - 6], ...ground], { stroke: 'faint', width: 4 });
  pen.text(s.yName, 4, 18, { ...NAME_STYLE, fill: 'muted' });
  pen.text(s.xName, x1, s.h - 22, { ...NAME_STYLE, fill: 'muted', align: 'right' });
}

/**
 * A piece by its words, or the place at (x, y), made when it
 * is asked for. `of` and `nth` name the point it belongs to.
 */
function findOnAxes(x, y, of, nth) {
  if (typeof x === 'string') {
    return this.kids.find((kid) => kid.tracks.label.target() === x || kid.text === x);
  }
  const on = lastCurve(this);
  if (!numeric(x) || (!numeric(y) && !on)) return null;
  const height = y === undefined ? () => on.read().fn(readerOf(x)()) : y;
  const isIt = (kid) =>
    of
      ? kid.pointsOf === of && kid.nth === nth
      : kid.tracks.x.target() === x && kid.tracks.y.target() === height;
  const had = this.kids.find((kid) => kid.def === place.def && isIt(kid));
  if (had) return had;
  checkInside(this, x, height, 'the place');
  const node = place(x, height);
  node.maker = this;
  node.pointsOf = of;
  node.nth = nth;
  this.setKids([...this.kids, node]);
  return node;
}

export const axes = part('axes', {
  doc: `axes({ x: [0, 6], y: [0, 36], xLabel, yLabel, xUnit, yUnit }). Its pieces are made, then shown with add(piece); each reads the others at every frame.
.curve(fn, { upTo, from, to, as, label }) or .curve([[0, 35], [3, 110], ...], { smooth }) through points: traced while the words are said, or upTo a value() (what was drawn stays when it goes back; keep: false takes it along); .to(fn2) bends it and leaves the old one faint.
.level(1000, '1 core', { as }): one height with a name.
.dot(x, { on, y, show: 'x'|'y'|'both', label, drop }) rides the last curve; .to(x). .line(p, q, { show: 'slope' }) through two dots, places or [x, y]; .slope; the tangent when they meet.
.step(p, q, { across, up }) one along, one up, with their numbers; across and up are words in place of a number, or false for none; add(low.dot(t), { from: step.at('up'), copy: true }) writes the height into another chart. .steps([50, 75, 87.5], { as }) several along the last curve, one after the other. .span(80, 100, { label, as, on: 'y' }): a stretch of an axis, its ends may be a value(). .area(a, b, { under, over, show: 'total' }) down to the axis or to a second curve, .total. .points([[x, y], ...]).
ticks: false, or xTicks, yTicks: false, [0, 5, 10] or { 5: 'crash' }; frame: 'ground' leaves only the line below. .at(x, y) is a place for .put(part), .hold(part) or a link. zoom(dot, 20) narrows the window, zoom() returns, .to({ x, y }) sets it; .to({ yTimes: 60, yUnit: 's' }) tells the same picture in another unit`,
  example: `const ax = axes({ x: [0, 6], y: [0, 36], xLabel: 'seconds', yLabel: 'metres', xUnit: 's', yUnit: 'm' }), gap = value(2);
const trip = ax.curve((t) => t * t, { as: 'distance' }), a = ax.dot(3, { show: 'both' }), b = ax.dot(() => 3 + gap.now), chord = ax.line(a, b, { as: 'speed', show: 'slope' });
show(ax);
say\`\${() => add(trip)}A car pulls away, and this is how far it has gone. \${() => add(a, b)}Take two moments.\`;
say\`The line through them \${() => add(chord)}climbs eight metres per second.\`;
say\`\${() => gap.run(0)}Let one dot slide into the other, and the line becomes the tangent.\`;`,
  colours: { distance: 'blue', speed: 'green' },
  args(given, ...more) {
    const options = lastOptions(this, [], [given, ...more]) ?? {};
    const good = { ...options };
    for (const name of ['x', 'y']) {
      if (good[name] === undefined || isWindow(good[name])) continue;
      problem(`${name}: ${quote(good[name])} is not a window`, `write ${name}: [0, 6]`);
      delete good[name];
    }
    if (good.frame !== undefined && good.frame !== 'ground') {
      problem(
        `frame: ${quote(good.frame)}`,
        "write frame: 'ground' for the line below alone, or leave it out",
      );
      delete good.frame;
    }
    return good;
  },
  hidden: ['wide'],
  props: {
    x: ['numbers', [0, 10]],
    y: ['numbers', [0, 10]],
    xLabel: 'text',
    yLabel: 'text',
    xUnit: ['fixed', ''],
    yUnit: ['fixed', ''],
    ticks: 'fixed',
    xTicks: 'fixed',
    yTicks: 'fixed',
    frame: 'fixed',
    wide: 'fixed',
  },
  options: {
    to: ['d'],
    curve: CURVE_OPTIONS,
    line: [...LOOK_OPTIONS, 'show', 'digits', 'dashed'],
    step: ['as', 'state', 'across', 'up', 'digits'],
    steps: ['as', 'state', 'across', 'up', 'digits'],
    span: [...LOOK_OPTIONS, 'on'],
    area: [...LOOK_OPTIONS, 'under', 'over', 'show', 'digits'],
    points: LOOK_OPTIONS,
    level: [...LOOK_OPTIONS, 'dashed'],
    dot: [...LOOK_OPTIONS, 'x', 'y', 'on', 'show', 'drop', 'hollow', 'digits'],
  },
  objects: { to: 1 },
  inner: ['own', 'look', 'pair', 'tick'],
  size: axesSize,
  reads() {
    return [this.now.xLabel, this.now.yLabel].filter(Boolean).length * 2;
  },
  clip: (_pen, s) => ({ x: s.x0 - 2, y: s.y1 - 14, w: s.x1 - s.x0 + 16, h: s.y0 - s.y1 + 19 }),
  /**
   * The plot at this frame: its edges x0, x1, y0 (below)
   * and y1 in px, and the way from numbers to px.
   */
  live(pen, s) {
    const { left, right } = marginsOf(this, pen);
    s.x0 = left;
    s.x1 = s.w - right;
    s.yName = withName(s.yLabel, s.yUnit);
    s.xName = withName(s.xLabel, s.xUnit);
    s.y1 = s.yName ? 82 : 16;
    s.y0 = s.h - (s.xName ? 62 : 12) - (ticksOf(this, 'x') === false ? 0 : 46);
    s.toX = (v) => s.x0 + ((v - s.x[0]) / (s.x[1] - s.x[0])) * (s.x1 - s.x0);
    s.toY = (v) => s.y0 - ((v - s.y[0]) / (s.y[1] - s.y[0])) * (s.y0 - s.y1);
    s.at = (x, y) => [s.toX(x), s.toY(y)];
  },
  draw: drawAxes,
  find: findOnAxes,
  keys() {
    const { x, y } = this.now;
    const labels = this.kids.map((kid) => kid.tracks.label.target());
    return [
      `a place from ${formatTick(x[0])}, ${formatTick(y[0])} to ${formatTick(x[1])}, ${formatTick(y[1])}`,
      ...labels.filter((label) => typeof label === 'string'),
    ];
  },
  /** Words get their side, and numbers their digits, once: over all that a piece goes through. */
  settle(film, setClock) {
    for (const node of film.nodes) {
      if (node.def.name === 'axes' && node.homes.length) placeWords(node, film, setClock);
    }
  },
  zoom: zoomWindow,
  verbs: {
    ...pieceVerbs,
    ...windowVerbs,
    ...tickVerbs,
  },
});
