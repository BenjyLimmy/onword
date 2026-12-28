// Verbs of axes that add a piece.

import { all, problem } from '../../part/index.js';
import { nothing, quote } from '../../problems.js';
import { numeric } from '../shared/plot.js';
import { area } from './area.js';
import {
  checkCurve,
  checkInside,
  curveFromPoints,
  flatPoints,
  isPlainOptions,
} from './arguments.js';
import { curve } from './curve.js';
import { dot } from './dot.js';
import { checkedPair, lastCurve } from './ends.js';
import { level } from './level.js';
import { line } from './line.js';
import { points } from './points.js';
import { span } from './span.js';
import { step } from './step.js';

const ORIGIN = { at: () => [0, 0] };

export const pieceVerbs = {
  curve(shape, options) {
    const fn = Array.isArray(shape) ? curveFromPoints(shape, options?.smooth) : shape;
    return addPiece(this, curve(checkCurve(this, fn) ? fn : () => 0, options));
  },
  level(y, label, options) {
    if (isPlainOptions(label)) return this.level(y, undefined, label);
    let height = y;
    if (!numeric(y)) {
      problem(`a level needs a height, not ${quote(y)}`, "write ax.level(1000, '1 core')");
      height = this.now.y[0];
    }
    checkInside(this, undefined, height, `the level ${quote(label ?? height)}`);
    return addPiece(this, level(height, label, options));
  },
  dot(x, y, options) {
    const node = dot(x, y, options);
    const { tracks } = node;
    const on = node.now.on ?? lastCurve(this);
    if (node.now.on?.def) node.now.on.used = true; // named on purpose: it may stay unseen
    if (tracks.y.target() === undefined && !on) {
      problem(
        'a dot needs a curve to lie on, or its height',
        'draw a curve first, or write ax.dot(3, 9)',
      );
      tracks.y.first = 0;
    }
    if (tracks.y.target() === undefined) tracks.on.first = on;
    if (!numeric(tracks.x.target())) {
      problem(`a dot needs a number, not ${quote(tracks.x.target())}`, 'write ax.dot(3)');
      tracks.x.first = this.now.x[0];
    }
    checkInside(this, tracks.x.target(), undefined, 'the dot');
    return addPiece(this, node);
  },
  line(p, q = p, options) {
    if (isPlainOptions(q)) return this.line(p, p, q);
    const [from, to] = checkedPair(this, p, q, 'a line');
    return addPiece(this, line(from ?? ORIGIN, to ?? ORIGIN, options));
  },
  step(p, q, options) {
    const [from, to] = checkedPair(this, p, q, 'a step');
    return addPiece(this, step(from ?? ORIGIN, to ?? ORIGIN, options));
  },
  /** One step after the other along the last curve, each from the end of the one before. */
  steps(xs, options) {
    if (!Array.isArray(xs) || xs.length < 2 || !xs.every(numeric)) {
      problem(`steps go from place to place, not ${quote(xs)}`, 'write ax.steps([50, 75, 87.5])');
      return nothing;
    }
    if (!lastCurve(this)) {
      problem('steps go along a curve', 'draw it first: ax.curve((x) => x * x)');
      return nothing;
    }
    return all(
      ...xs.slice(1).map((x, i) => {
        const node = this.step(xs[i], x, options);
        node.tracks.nth.first = i;
        node.tracks.many.first = xs.length - 1;
        return node;
      }),
    );
  },
  /** A stretch of an axis, on the axis itself: what is free, what is over the limit. */
  span(from, to, options) {
    if (numeric(from) && numeric(to)) return addPiece(this, span(from, to, options));
    problem(
      `a span goes from a number to a number, not ${quote(from)} to ${quote(to)}`,
      "write ax.span(80, 100, { label: 'free' })",
    );
    return addPiece(this, span(...this.now.x, options));
  },
  area(a, b, options = {}) {
    for (const name of ['under', 'over']) {
      const border = options[name];
      if (border?.def) {
        border.used = true;
      } else if (border !== undefined) {
        problem(`${name}: ${quote(border)} is not a curve`, 'give what ax.curve() returned');
        return this.area(a, b, { ...options, [name]: undefined });
      }
    }
    const under = options.under ?? lastCurve(this);
    if (!under) {
      problem('an area needs a curve over it', 'draw a curve first: ax.curve((x) => x * x)');
    }
    const flat = { read: () => ({ fn: () => 0 }) };
    return addPiece(this, area(a, b, { ...options, under: under ?? flat }));
  },
  points(data, options) {
    return addPiece(this, points(flatPoints(data) ?? [], options));
  },
  put(x, ...at) {
    return this.at(...at).put?.(x) ?? x;
  },
};

/** Takes a piece in: it is there from the start, and seen when it is added. */
function addPiece(axes, x) {
  x.owner = axes;
  x.maker = axes;
  x.seen.first = 0;
  axes.setKids([...axes.kids, x]);
  // areas are drawn under curves, and curves under dots
  axes.ever = new Set([...axes.ever].sort((a, b) => (a.def.layer ?? 9) - (b.def.layer ?? 9)));
  return x;
}
