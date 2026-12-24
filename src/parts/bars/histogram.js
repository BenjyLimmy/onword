// The part `histogram`: how many fell where on a line of numbers.

import { linear, Node, part, problem, rig } from '../../part/index.js';
import { nothing, quote } from '../../problems.js';
import { digits, isTight, unitOnLine, withUnit } from '../shared/numbers.js';
import { inOrder } from '../shared/order.js';
import { roundTicks } from '../shared/round-ticks.js';
import { bin, FALL_TIME, NUMBER_STYLE } from './bin.js';
import { bracket } from './bracket.js';
import { decimalsOf, labelRoom, labelWidth, writeLabel } from './label.js';

const AXIS_ROOM_PX = 70;
const MOST_GRAINS = 14;

const written = (value) => digits(value, decimalsOf(value));

/** Several pieces as one, as at() gives them. */
const asOne = (node, pieces) => Node.prototype.span.call(node, pieces);

/** One bin gets n more: they are in the air before they count. */
function dropInto(target, n, isAlone) {
  const { film } = rig;
  const next = target.now.n + n;
  const t = Math.max(film.t, target.readyAt);
  const d = isAlone ? 0 : Math.max(0.5, film.long(t) - FALL_TIME);
  const grains = Math.min(n, MOST_GRAINS, Math.max(1, Math.ceil(d * 7)));
  target.setOwn({ falls: [...target.now.falls, { t, d, grains }] });
  film.note(target, t, FALL_TIME, 'change');
  target.change('n', next, { t: t + FALL_TIME, d: Math.max(d, 0.08), ease: linear });
}

export const histogram = part('histogram', {
  doc: `histogram({ from, to, unit, step, counts, data: [numbers], label, as }): how many fell into each step of a line of numbers; counts: true writes how many over every step that has any. The label stands under the line.
.to([counts]) sets all steps.
.drop(value, count) or .drop([numbers]): they fall into place while the words are said; returns the step they fell into.
.at(1000) the step that holds 1000, .at([200, 1000]) all from 200 to 1000: .as() .mark().
.span(200, 1000, 'the tail', { as }): a name over a stretch, which takes its colour.`,
  example: `const times = histogram({ from: 0, to: 1000, unit: 'ms', label: 'answers from one server', as: 'quick' });
show(times);
say\`Out of a hundred answers, \${() => times.drop(10, 99)}ninety-nine come back at once.\`;
say\`One \${() => times.drop(1000, 1)}takes a whole second.\`;
say\`That rare slow end is called \${() => times.span(700, 1000, 'the tail', { as: 'slow' })}the tail.\`;`,
  colours: { quick: 'blue', slow: 'red' },
  ownLabel: true,
  sizes: false,
  sizesWhy: 'it takes the room that is there',
  atStart: ['step'],
  props: {
    from: ['fixed', 0],
    to: ['fixed', 100],
    unit: ['fixed', ''],
    step: 'fixed',
    counts: ['fixed', false],
  },
  options: { to: ['d'], span: ['as'] },
  takes: ['data'],
  make({ data = [] }) {
    const { from, to } = this.now;
    const step = this.now.step ?? (to - from) / 20;
    const length = Math.max(1, Math.min(80, Math.round((to - from) / step)));
    this.setKids(Array.from({ length }, () => bin()));
    for (const value of data) {
      const target = binOf(this, value);
      if (target) target.tracks.n.first++;
    }
  },
  size(pen, s) {
    const foot = labelRoom(this, s);
    const wide = labelWidth(this, pen, s);
    return {
      w: Math.max(1000, wide),
      h: 520 + foot,
      min: [Math.max(560, wide), 300 + foot],
      max: [1600, 760 + foot],
    };
  },
  arrange(pen, s) {
    const { left, right, top, base } = frameOf(this, pen, s);
    const one = (right - left) / s.kids.length;
    return s.kids.map((_, i) => ({ x: left + i * one, y: top, w: one, h: base - top }));
  },
  live(pen, s) {
    const frame = frameOf(this, pen, s);
    Object.assign(s, frame);
    s.x = (value) => frame.left + ((value - s.from) / (s.to - s.from)) * (frame.right - frame.left);
  },
  draw(pen, s) {
    pen.line(s.left, s.base + 2, s.right, s.base + 2, { stroke: 'muted', width: 4 });
    if (s.label) writeLabel(this, pen, s, s.h - labelRoom(this, s) / 2);
    const ticks = roundTicks(s.from, s.to);
    const y = s.base + 46;
    const { before, behind } = unitOnLine(s.unit);
    for (const value of ticks) {
      const x = Math.round(s.x(value));
      pen.line(x, s.base + 2, x, s.base + 18, { stroke: 'muted', width: 4, cap: 'flat' });
      const words = withUnit(written(value), before);
      pen.text(words, x, y, { ...NUMBER_STYLE, align: 'center', fill: 'muted' });
    }
    if (!behind || !ticks.length) return;
    const last = ticks.at(-1);
    const end = Math.round(s.x(last)) + pen.measure(written(last), NUMBER_STYLE) / 2;
    const x = end + (isTight(behind) ? 0 : 10);
    pen.text(behind.trim(), x, y, { ...NUMBER_STYLE, fill: 'muted' });
  },
  find(key) {
    if (!Array.isArray(key)) return binOf(this, key);
    const row = inOrder(this);
    const [a, b] = key.map((value) => row.indexOf(binOf(this, value)));
    return a >= 0 && b >= a ? row.slice(a, b + 1) : null;
  },
  keys() {
    const { from, to } = this.now;
    return [`a number from ${from} to ${to}`];
  },
  verbs: {
    drop(value, count = 1) {
      const { film } = rig;
      const added = new Map();
      for (const v of [value].flat()) {
        const target = binOf(this, v);
        if (!target) {
          this.at(v); // it says what is wrong
          return nothing;
        }
        added.set(target, (added.get(target) ?? 0) + (Array.isArray(value) ? 1 : count));
      }
      const falls = film && !film.still && film.onStage(this);
      const isAlone = [...added.values()].reduce((a, b) => a + b, 0) === 1;
      for (const [target, n] of added) {
        if (falls) {
          dropInto(target, n, isAlone);
        } else {
          target.to(target.now.n + n);
        }
      }
      const bins = [...added.keys()];
      return bins.length === 1 ? bins[0] : asOne(this, bins);
    },
    /**
     * With two numbers and words: a name over that stretch.
     * With a list: what the engine calls for several pieces.
     */
    span(from, to, text, options) {
      if (Array.isArray(from)) return asOne(this, from);
      const bins = this.at([from, to]);
      if (bins.isNothing) return nothing;
      const node = bracket(from, to, text ?? '');
      node.bins = bins;
      this.kid(node);
      if (options?.as) node.as(options.as);
      return node;
    },
    to(values, options) {
      const row = inOrder(this);
      if (!Array.isArray(values) || values.length !== row.length) {
        problem(
          `the histogram has ${row.length} steps and was given ${quote(values)}`,
          `give ${row.length} counts in [ ]`,
        );
        return this;
      }
      row.forEach((node, i) => {
        node.to(values[i], options);
      });
      return this;
    },
  },
});

function binOf(chart, value) {
  const { from, to } = chart.now;
  if (typeof value !== 'number' || value < from || value > to) return null;
  const row = inOrder(chart);
  const nth = Math.floor(((value - from) / (to - from)) * row.length);
  return row[Math.min(row.length - 1, nth)];
}

function frameOf(chart, pen, s) {
  const last = roundTicks(s.from, s.to).at(-1);
  const hasNames = [...chart.ever].some((kid) => kid.def === bracket.def);
  const { behind } = unitOnLine(s.unit);
  const unitWidth = behind ? pen.measure(behind.trim(), NUMBER_STYLE) + 10 : 0;
  return {
    left: 26,
    right: s.w - 16 - pen.measure(written(last), NUMBER_STYLE) / 2 - unitWidth,
    top: 12 + (hasNames ? 88 : 0) + (s.counts ? 50 : 0),
    base: s.h - AXIS_ROOM_PX - labelRoom(chart, s),
  };
}
