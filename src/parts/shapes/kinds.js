// All shapes but the circle.
import { all, clamp, isOptions, LAST, problem, rig } from '../../part/index.js';
import { quote } from '../../problems.js';
import { takeIn } from './board.js';
import { arcPoints } from './circle-form.js';
import { faceColour, paler, shapeKind } from './kind.js';
import { standAt } from './move-verbs.js';
import { RADIANS_PER_DEGREE, rotate } from './points.js';
import { commonPart, partOutside, signedArea } from './polygons.js';

/** The sides of a polygon by their names, or else by 1, 2, 3; words stand outside of it. */
function sidesOf(points, names) {
  const way = signedArea(points) < 0 ? -1 : 1;
  const sides = points.map(([x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length];
    const length = Math.hypot(nextX - x, nextY - y) || 1;
    const side = {
      line: [
        [x, y],
        [nextX, nextY],
      ],
      at: [(x + nextX) / 2, (y + nextY) / 2],
      out: [(way * (nextY - y)) / length, (-way * (nextX - x)) / length],
    };
    return [names?.[i] ?? i + 1, side];
  });
  return Object.fromEntries(sides);
}

export const rect = shapeKind('rect', {
  props: { w: ['number', 1], h: ['number', 1] },
  outline({ w, h }) {
    const ring = [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ];
    return { rings: [ring], sides: sidesOf(ring, ['bottom', 'right', 'top', 'left']) };
  },
  verbs: {
    /** Its width and its height, or one length for both. */
    to(w, ...more) {
      const options = isOptions(more.at(-1)) ? more.pop() : undefined;
      return this.goThere({ w, h: more[0] ?? w }, options);
    },
    /**
     * Into n equal parts side by side, or { down: true } on top
     * of each other: from now on they are shapes of their own.
     */
    cut(n = 2, { down = false } = {}) {
      if (!(Number.isInteger(n) && n > 1 && n <= 60)) {
        problem(`${this.title}.cut(${quote(n)}) needs how many parts there will be`, 'cut(4)');
        return this;
      }
      const { film } = rig;
      this.parts = Array.from({ length: n }, (_, i) => partOf(this, i, n, down));
      if (film?.onStage(this)) {
        for (const piece of this.parts) film.add(piece);
        this.seen.key(film.t + (film.still ? 0 : 0.9), 0, 0);
        this.gone = film.t;
      }
      return all(...this.parts);
    },
  },
  options: { cut: ['down'] },
  part(key) {
    return this.parts?.[(key < 0 ? this.parts.length : -1) + key];
  },
});

/** The part i of n of a rectangle that is cut, where it lies in the whole. */
function partOf(whole, i, n, down) {
  const { w, h } = whole.now;
  const { x, y, a } = whole.end();
  const middle = down ? [0, h / 2 - ((i + 0.5) * h) / n] : [((i + 0.5) * w) / n - w / 2, 0];
  const [dx, dy] = rotate(middle, a);
  const pose = { x: x + dx, y: y + dy, a };
  const piece = takeIn(
    whole.board,
    rect({
      w: down ? w : w / n,
      h: down ? h / n : h,
      at: [pose.x, pose.y],
      fill: whole.tracks.fill.target(),
    }),
  );
  piece.tracks.as.first = whole.tracks.as.target();
  piece.cutFrom = whole;
  if (a) standAt(piece, pose);
  return piece;
}

export const polygon = shapeKind('polygon', {
  props: { points: 'fixed' },
  outline({ points }) {
    const middle = [0, 0];
    for (const [x, y] of points) {
      middle[0] += x / points.length;
      middle[1] += y / points.length;
    }
    return { rings: [points], sides: sidesOf(points), middle };
  },
});

export const segment = shapeKind('segment', {
  props: { points: 'fixed' },
  isFlat: true,
  open: true,
  outline({ points: [from, to] }) {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const length = Math.hypot(dx, dy) || 1;
    const way = dx >= 0 ? 1 : -1;
    const out = [(-way * dy) / length, (way * dx) / length];
    const at = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    return {
      open: true,
      rings: [[from, to]],
      sides: { 1: { at, out }, above: { at, out }, below: { at, out: out.map((v) => -v) } },
    };
  },
});

export const sector = shapeKind('sector', {
  props: { r: ['number', 1], from: ['number', 0], to_: ['number', 90] },
  outline({ r, from, to_: to }) {
    const line = arcPoints(r, from * RADIANS_PER_DEGREE, to * RADIANS_PER_DEGREE);
    const angle = ((from + to) / 2) * RADIANS_PER_DEGREE;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return {
      rings: [[[0, 0], ...line]],
      middle: [cos * r * 0.6, sin * r * 0.6],
      sides: { rim: { line, at: [cos * r, sin * r], out: [cos, sin] } },
    };
  },
  verbs: {
    to(degrees, options) {
      return this.goThere({ to_: degrees }, options);
    },
  },
});

/** Columns of unit squares that stand on one line. */
export const tiles = shapeKind('tiles', {
  props: { heights: 'fixed' },
  enters: 'long',
  outline({ heights }) {
    const left = -heights.length / 2;
    const bottom = -Math.max(...heights) / 2;
    const squareAt = (x, y) => [
      [x, y],
      [x + 1, y],
      [x + 1, y + 1],
      [x, y + 1],
    ];
    return {
      rings: heights.flatMap((height, i) =>
        Array.from({ length: height }, (_, j) => squareAt(i + left, j + bottom)),
      ),
    };
  },
});

/** What two shapes have in common, or what one has alone. */
export const region = shapeKind('region', {
  props: { of: 'fixed', other: 'fixed', how: 'fixed' },
  outline({ of, other, how }) {
    const a = of.geometry().rings[0];
    const b = other.geometry().rings[0];
    const rings = how === 'and' ? [commonPart(a, b)] : partOutside(a, b);
    return { rings: rings.filter((ring) => ring.length), hole: how === 'minus' };
  },
  draw(pen, s, up) {
    const toPx = this.px(s, up);
    const steps = this.geometry().rings.flatMap((ring) => [
      ...ring.map(toPx).flatMap(([x, y], i) => [i ? 1 : 0, x, y]),
      3,
    ]);
    if (!steps.length) return;
    // what lies under it still shows a little
    const fill = paler(faceColour(this.inkOf(s), s), 0.94 * clamp(s.enter));
    pen.path(steps, { fill });
  },
});

/** Words on the board, as a shape without an outline: its side `center` has them. */
export const words = shapeKind('words', {
  props: { text: 'text', big: ['fixed', 'l'] },
  ownGhost: false,
  isFlat: true,
  main: 'text',
  enters: LAST.enter,
  outline() {
    return { rings: [[[0, 0]]], sides: {} };
  },
  draw() {},
  verbs: {
    to(text) {
      this.sideNode('center').to(text);
      return this;
    },
    /** The ring goes round the words: the shape itself is only the point where they stand. */
    mark(...given) {
      this.sideNode('center').mark(...given);
      return this;
    },
  },
});
