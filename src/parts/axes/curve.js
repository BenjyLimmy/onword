// The part `curve`: a function of x, or a line through points.
import { amount, clamp, isLive, LAST, mix, Node, part, rig, smooth } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { readerOf } from '../shared/numbers.js';
import { numeric, ownerOf } from '../shared/plot.js';
import { drawnShare, GHOST_PX, outlined, paler, withGhost } from '../shared/strokes.js';
import { checkCurve, curveFromPoints } from './arguments.js';
import {
  curvePieces,
  drawnRange,
  screenAngle,
  sharedStretches,
  tangent,
} from './curve-geometry.js';
import { HOLD_AT_PLACE, plotRect, titleGetters, windowNow } from './piece.js';
import { drawPieceWords, wordsShown } from './piece-words.js';

const OVERLAP_WIDTH = 20;

/** Under a line that another one lies on, a wide band in its own colour, so that both are seen. */
export function drawOverlapBands(pen, node, s, up) {
  for (const other of node.liesOver ?? []) {
    const alpha = rig.film.presence(other);
    if (alpha < 0.01) continue;
    const mine = node.def.placeAlong.call(node, s, up);
    const theirs = other.def.placeAlong.call(other, other.read(), up);
    for (const [from, to] of sharedStretches(mine, theirs)) {
      const points = Array.from({ length: 49 }, (_, i) => {
        const x = mix(from, to, i / 48);
        return [x - up.x0, mine.f(x) - up.y1];
      });
      pen.group({ alpha }, () =>
        pen.poly(points, { stroke: s.tone.line, width: OVERLAP_WIDTH, cap: 'flat' }),
      );
    }
  }
}

/** Where a curve leaves the window on the way to x, looked for backwards from there. */
function lastInside(fn, lo, x, [bottom, top]) {
  const inside = (v) => {
    const y = fn(v);
    return y >= bottom && y <= top;
  };
  if (inside(x)) return x;
  const step = (x - lo) / 60;
  let i = 0;
  while (i < 60 && !inside(x - step * i)) i++;
  let within = x - step * i;
  let beyond = x - step * (i - 1);
  for (let n = 0; n < 24; n++) {
    const middle = (within + beyond) / 2;
    if (inside(middle)) {
      within = middle;
    } else {
      beyond = middle;
    }
  }
  return within;
}

/** A curve that had no end yet moves it from the end of the window. */
function changeProp(node, name, value) {
  const isEnd = name === 'upTo' || name === 'from' || name === 'to';
  if (isEnd && node.tracks[name].target() == null && rig.film) {
    node.change(name, ownerOf(node).now.x[name === 'from' ? 0 : 1], { d: 0 });
  }
  node.change(name, value);
}

/** A picture of it would show waves that are not there. */
function tellTooFast(node) {
  rig.film?.problem?.(
    `${node.title} swings to and fro faster than the screen can show`,
    'show less of it, axes({ x: [0, 1] }), or draw a slower one',
    node.site,
  );
}

export const curve = part('curve', {
  holds: HOLD_AT_PLACE,
  args: ['fn'],
  main: 'fn',
  layer: 2,
  ownLabel: true,
  ownMark: true,
  enter: 'draw',
  leaves: 0.35,
  sizes: false,
  isLine: true,
  hidden: ['old'],
  atStart: ['keep', 'smooth'],
  ownGhost: true,
  props: {
    fn: 'shape',
    upTo: 'number',
    keep: ['fixed', true],
    from: 'number',
    to: 'number',
    dashed: ['fixed', false],
    smooth: ['fixed', false],
    old: 'fixed',
  },
  enters() {
    return isLive(this.tracks.upTo.target()) ? LAST.state : 'long';
  },
  rect: plotRect,
  placeNow() {
    const s = this.read();
    const x = drawnRange(s, ownerOf(this).read(), this)[1];
    return [x, s.fn(x)];
  },
  /** What a measured height that comes from elsewhere stands at: from the x axis up to its end. */
  stroke(_pen, _s, up) {
    const [x, y] = this.def.placeNow.call(this);
    const across = up.toX(x) - up.x0;
    return { ends: [across, up.y0 - up.y1, across, up.toY(y) - up.y1] };
  },
  /** Its height over every px of the plot, and how far it has been drawn. */
  placeAlong(s, up) {
    const [lo, hi] = drawnRange(s, up, this);
    const [share] = drawnShare(this, { t: clock.t, enter: this.seen.at(clock.t) });
    const pxPerUnit = (up.x1 - up.x0) / (up.x[1] - up.x[0]);
    return {
      f: (x) => up.toY(s.fn(up.x[0] + (x - up.x0) / pxPerUnit)),
      lo: up.toX(lo),
      hi: up.toX(mix(lo, hi, share)),
    };
  },
  body() {
    const s = this.read();
    const up = windowNow(this);
    const high = up.y0 - up.y1;
    const seen = curvePieces(s.fn, up, ...drawnRange(s, up, this))
      .flat()
      .filter(([, y]) => y >= 0 && y <= high);
    if (!seen.length) return [0, 0, up.x1 - up.x0, high];
    const xs = seen.map(([x]) => x);
    const ys = seen.map(([, y]) => y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return [x, y, Math.max(...xs) - x, Math.max(...ys) - y];
  },
  words(s, up) {
    if (!amount(s.label)) return null;
    const drawn = this.anchor === undefined ? s : { ...s, upTo: undefined };
    const [lo, hi] = drawnRange(drawn, up, this);
    const x = lastInside(s.fn, lo, clamp(this.anchor ?? hi, lo, hi), up.y);
    return {
      text: s.label,
      px: up.toX(x),
      py: up.toY(s.fn(x)),
      angle: screenAngle(s.fn, x, up),
      gap: 20 + (this.extraGap ?? 0),
    };
  },
  draw(pen, s, up) {
    const [share, alpha] = drawnShare(this, s);
    const [lo, hi] = drawnRange(s, up, this);
    const to = mix(lo, hi, share);
    const drawLine = (fn, stroke, width, dash = s.dashed) => {
      const pieces = curvePieces(fn, up, lo > up.x[0] ? lo : undefined, to);
      if (pieces.tooFast) tellTooFast(this);
      for (const points of pieces) pen.poly(points, { stroke, width, dash });
    };
    this.drawOldCurves(s, (fn, alpha) =>
      pen.group({ alpha }, () => drawLine(fn, paler(s.tone.line, 0.35), 'bold')),
    );
    pen.group({ alpha }, () => {
      outlined(pen, s.marked, (stroke, width) => drawLine(s.fn, stroke, width));
      drawOverlapBands(pen, this, s, up);
      withGhost(pen, s.ghost, (isGhost) =>
        isGhost ? drawLine(s.fn, s.tone.line, GHOST_PX, true) : drawLine(s.fn, s.tone.line, 'bold'),
      );
    });
    drawPieceWords(pen, this, s, up, up.x0, up.y1, alpha * wordsShown(this, s.t));
  },
  find(x) {
    return numeric(x) ? ownerOf(this).at(x, () => this.read().fn(readerOf(x)())) : null;
  },
  keys() {
    return this.owner?.now.x ?? [];
  },
  get: {
    ...titleGetters,
    slope(s) {
      const x = this.def.placeNow.call(this)[0];
      return tangent(s.fn, x, 1e-4);
    },
  },
  verbs: {
    /**
     * Bends into another curve; the old one stays behind,
     * faint, until the next one or the next picture.
     */
    to(shape, options) {
      const fn = Array.isArray(shape) ? curveFromPoints(shape, this.now.smooth) : shape;
      if (!checkCurve(ownerOf(this), fn)) return this;
      const was = this.tracks.fn.target();
      const before = this.tracks.old.target();
      const isSeen = rig.film?.onStage(this) && !rig.film.still;
      this.goThere({ fn }, options);
      if (isSeen) {
        const { t } = this.tracks.fn.keys.at(-1);
        this.change('old', { fn: was, t, before }, { t });
      }
      return this;
    },
    set(props) {
      for (const [name, value] of Object.entries(props)) {
        if (name === 'fn') {
          this.to(value);
        } else if (this.def.changes.includes(name)) {
          changeProp(this, name, value);
        } else {
          Node.prototype.set.call(this, { [name]: value });
        }
      }
      return this;
    },
    /** The curve it was before, until the next picture, and the one before that while it goes. */
    drawOldCurves({ old, t }, draw) {
      if (!old) return;
      const { pictures } = rig.film;
      const next = pictures.find((p) => p.t > old.t + 0.01)?.t ?? Infinity;
      const gone = 1 - smooth(clamp((t - next) / LAST.leave));
      const come = smooth(clamp((t - old.t) / LAST.state));
      const { before } = old;
      const samePicture = before && !pictures.some((p) => p.t > before.t + 0.01 && p.t < old.t);
      if (samePicture && come < 1) draw(before.fn, 1 - come);
      if (gone > 0) draw(old.fn, gone);
    },
  },
});
