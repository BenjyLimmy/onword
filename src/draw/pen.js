/**
 * The pen: records what to draw as a display list.
 *
 *   await loadFonts(); // once, before anything is measured
 *   const pen = createPen().start();
 *   pen.rect(0, 0, 200, 90, { fill: 'surface', stroke: 'edge', width: 'thin', radius: 'm' });
 *   paint(ctx, pen.finish(), { theme: 'paper' });
 *
 * rect, clip: x, y is the top left corner; circle, icon: the centre; text: y is the optical middle
 * of the line, x its left end, middle or right end (`align`).
 * Colours, widths, radii and text sizes are names of the theme; widths and sizes may be px.
 * ['blue', 'green', 0.3] is a mix, see('blue', 0.5) lets what is behind show through.
 * A stroke lies inside its own box, so neighbours line up to the pixel.
 * alpha in a style: what that call draws fades as one thing.
 */

import {
  clampShare,
  colourName,
  failUnknown,
  fromTheme,
  rounded2,
  rounded5,
  roundedFor,
  strokeWidth,
} from './arguments.js';
import { emptyBox } from './display-list.js';
import { icons } from './icons.js';
import { measure } from './measure.js';
import { OP_LENGTH, pathThrough } from './path.js';
import { drawArrow } from './pen-arrow.js';
import { writeText } from './pen-text.js';
import { parse } from './svg-path.js';
import { RADIUS } from './theme.js';

export const createPen = () => new Pen();

export class Pen {
  /** An object made from this pen with Object.create() records into the same list. */
  constructor() {
    this._ = { list: [], box: emptyBox(), scale: 1, round: rounded2 };
  }

  start() {
    this._.list = [];
    this._.box = emptyBox();
    return this;
  }

  finish() {
    return this._.list;
  }

  get list() {
    return this._.list;
  }

  _grow(x0, y0, x1, y1) {
    const b = this._.box;
    if (x0 < b[0]) b[0] = x0;
    if (y0 < b[1]) b[1] = y0;
    if (x1 > b[2]) b[2] = x1;
    if (y1 > b[3]) b[3] = y1;
  }

  /** Draws in a group of its own, which fades; `draw` gets the style without its alpha. */
  _pale({ alpha, ...style }, draw) {
    return this.group({ alpha }, () => draw(style));
  }

  _style(s) {
    const lw = s.stroke ? strokeWidth(s.width) : 0;
    const up = s.upTo === undefined ? 1 : clampShare(s.upTo);
    return [
      s.fill ? colourName(s.fill) : 0,
      s.stroke && up > 0 && lw > 0 ? colourName(s.stroke) : 0,
      lw,
      dashOf(s.dash),
      up,
    ];
  }

  rect(x, y, w, h, style = {}) {
    if (style.alpha !== undefined) return this._pale(style, (st) => this.rect(x, y, w, h, st));
    if (w <= 0 || h <= 0) return this;
    const s = this._style(style);
    if (!s[0] && !s[1]) return this;
    const r = Math.min(fromTheme(RADIUS, 'radius', style.radius, 0), w / 2, h / 2);
    this._.list.push([
      'r',
      this._.round(x),
      this._.round(y),
      this._.round(w),
      this._.round(h),
      this._.round(r),
      ...s,
    ]);
    this._grow(x, y, x + w, y + h);
    return this;
  }

  /** fade: its fill is light, strongest in the middle and nothing at the rim. */
  circle(cx, cy, r, style = {}) {
    if (style.alpha !== undefined) return this._pale(style, (st) => this.circle(cx, cy, r, st));
    if (r <= 0) return this;
    const s = this._style(style);
    if (!s[0] && !s[1]) return this;
    if (style.fade && !s[0])
      throw new Error("pen: a circle with fade needs a fill: { fill: 'yellow', fade: true }");
    const circle = ['c', this._.round(cx), this._.round(cy), this._.round(r), ...s];
    this._.list.push(style.fade ? [...circle, 1] : circle);
    this._grow(cx - r, cy - r, cx + r, cy + r);
    return this;
  }

  /**
   * commands: an SVG path string, the same as a list ([['M', 0, 0], ['L', 9, 9]]), or a flat path
   * from parse() or arc().
   */
  path(commands, style = {}) {
    if (style.alpha !== undefined) return this._pale(style, (st) => this.path(commands, st));
    const p = flatPath(commands);
    const s = this._style(style);
    if ((!s[0] && !s[1]) || !p.length) return this;
    const q = new Array(p.length);
    const m = s[2] / 2;
    for (let i = 0; i < p.length; ) {
      const op = p[i];
      const k = OP_LENGTH[op];
      q[i] = op;
      for (let j = 1; j < k; j += 2) {
        const x = this._.round(p[i + j]);
        const y = this._.round(p[i + j + 1]);
        q[i + j] = x;
        q[i + j + 1] = y;
        this._grow(x - m, y - m, x + m, y + m);
      }
      i += k;
    }
    this._.list.push(['p', q, ...s, style.cap === 'flat' ? 0 : 1]);
    return this;
  }

  line(x1, y1, x2, y2, style = {}) {
    return this.path([0, x1, y1, 1, x2, y2], { stroke: 'line', ...style, fill: undefined });
  }

  /**
   * points: [[x, y], ...]. closed; smooth: a curve through every point; radius: rounded corners.
   */
  poly(points, style = {}) {
    if (points.length < 2) return this;
    return this.path(
      pathThrough(points, { ...style, radius: fromTheme(RADIUS, 'radius', style.radius, 0) }),
      style,
    );
  }

  /**
   * Stops exactly on its last point. head: 'end' (default), 'both', 'none'. The head rides the
   * front while upTo grows; of an arrow that is shorter than its head nothing is seen.
   */
  arrow(points, style = {}) {
    if (style.alpha !== undefined) return this._pale(style, (st) => drawArrow(this, points, st));
    return drawArrow(this, points, style);
  }

  /**
   * One line of text. size, weight 400 to 800, font 'ui' | 'mono' | 'math' (and 'math.italic',
   * 'math.bold', 'math.1' to 'math.4', 'math.ams'), fill, align 'left' | 'center' | 'right', base
   * 'middle' | 'line', digits: 'even' gives every digit the same room, halo: a colour (mostly
   * 'ground') that keeps lines behind it off the letters. upTo writes it on. s may be a list of
   * [string, colour] pairs. Returns its width.
   */
  text(s, x, y, style = {}) {
    if (style.alpha === undefined) return writeText(this, s, x, y, style);
    let width;
    this._pale(style, (st) => {
      width = writeText(this, s, x, y, st);
    });
    // nothing at all is drawn when it is not seen: it still has its width
    return width ?? writeText(this, s, x, y, { ...style, upTo: 0 });
  }

  /**
   * x, y is the centre. style.stroke is the colour (default ink), style.fill the inside of closed
   * shapes.
   */
  icon(name, x, y, size, { stroke = 'ink', fill, upTo, alpha } = {}) {
    if (!icons[name]) failUnknown('icon', name, Object.keys(icons));
    if (alpha !== undefined) {
      const style = { stroke, fill, upTo, alpha };
      return this._pale(style, (st) => Pen.prototype.icon.call(this, name, x, y, size, st));
    }
    const up = upTo === undefined ? 1 : clampShare(upTo);
    if (up <= 0 || size <= 0) return this;
    this._.list.push([
      'i',
      name,
      this._.round(x),
      this._.round(y),
      this._.round(size),
      colourName(stroke),
      fill ? colourName(fill) : 0,
      up,
    ]);
    this._grow(x - size / 2, y - size / 2, x + size / 2, y + size / 2);
    return this;
  }

  /**
   * Things that move, grow, fade or go quiet together.
   * cx, cy: the point in the group's own px that scale and rotate (in turns) leave in place.
   * alpha: the group fades as one thing. quiet: 0..1, colours sink towards the ground (what focus
   * does); nothing shows through.
   * An inner group with its own quiet decides for itself. scope: 'terminal' uses the terminal's
   * colours.
   */
  group({ x = 0, y = 0, cx = 0, cy = 0, scale = 1, rotate = 0, alpha = 1, quiet, scope } = {}, fn) {
    alpha = clampShare(alpha);
    if (alpha <= 0 || scale <= 0) return this;
    const { inner, box: b } = this._apart(fn, scale);
    // a window past which all of its content lies shows nothing
    if (!inner.length || b[0] > b[2]) return this;
    this._.list.push([
      'g',
      this._.round(x + cx),
      this._.round(y + cy),
      rounded5(scale),
      rounded5(rotate),
      this._.round(cx),
      this._.round(cy),
      alpha,
      quiet === undefined ? -1 : clampShare(quiet),
      scope ?? 0,
      b.map((v) => this._.round(v)),
      inner,
    ]);
    const co = Math.cos(rotate * Math.PI * 2) * scale;
    const si = Math.sin(rotate * Math.PI * 2) * scale;
    for (const [px, py] of [
      [b[0], b[1]],
      [b[2], b[1]],
      [b[0], b[3]],
      [b[2], b[3]],
    ]) {
      const u = px - cx;
      const v = py - cy;
      const X = x + cx + co * u - si * v;
      const Y = y + cy + si * u + co * v;
      this._grow(X, Y, X, Y);
    }
    return this;
  }

  _apart(fn, larger = 1) {
    const before = { ...this._ };
    const scale = before.scale * larger;
    const round = larger === 1 ? before.round : roundedFor(scale);
    Object.assign(this._, { list: [], box: emptyBox(), scale, round });
    try {
      fn(this);
      return { inner: this._.list, box: this._.box };
    } finally {
      Object.assign(this._, before);
    }
  }

  /** Only what falls inside the rectangle is seen. */
  clip(x, y, w, h, fn, { radius } = {}) {
    if (w <= 0 || h <= 0) return this;
    const { inner, box: b } = this._apart(fn);
    if (!inner.length) return this;
    this._.list.push([
      'k',
      this._.round(x),
      this._.round(y),
      this._.round(w),
      this._.round(h),
      this._.round(fromTheme(RADIUS, 'radius', radius, 0)),
      inner,
    ]);
    const x0 = Math.max(x, b[0]);
    const y0 = Math.max(y, b[1]);
    const x1 = Math.min(x + w, b[2]);
    const y1 = Math.min(y + h, b[3]);
    if (x1 > x0 && y1 > y0) this._grow(x0, y0, x1, y1);
    return this;
  }

  measure(s, style) {
    return measure(s, style);
  }
}

function dashOf(dash) {
  if (!dash) return 0;
  return dash === true ? 1 : dash;
}

function flatPath(commands) {
  if (typeof commands === 'string') return parse(commands);
  return Array.isArray(commands[0]) ? parse(commands.map((c) => c.join(' ')).join(' ')) : commands;
}
