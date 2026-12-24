// The part `plane`: the grid of two directions, vectors
// on it, and what a matrix does to all of it together.
import { clamp, known, part, problem, rig, smooth } from '../../part/index.js';
import { quote } from '../../problems.js';
import { place } from '../shared/place.js';
import { numeric } from '../shared/plot.js';
import { keepDigits, sameDigits } from '../shared/readings.js';
import { drawMovedGrid, drawStillGrid } from './grid.js';
import {
  determinant,
  IDENTITY,
  inverse,
  mixed,
  multiply,
  readMatrix,
  transform,
  wayTo,
} from './matrix.js';
import { vector } from './vector.js';
import { chooseSides } from './word-sides.js';

/** How far a matrix is from the plane as it was: 1 as soon as that can be seen. */
const movedShare = (matrix) =>
  smooth(clamp(Math.max(...matrix.map((v, i) => Math.abs(v - IDENTITY[i]))) * 5));

export const plane = part('plane', {
  doc: `plane(range): a grid from -range to range, or as far as there is room.
.vector(x, y, { as, label, show: true, from }) is an arrow; show writes its two numbers, from: another vector puts it at that one's tip. add(v) draws it. v.to(x, y), v.x and v.y where its tip is now.
.apply([[a, b], [c, d]]) moves the grid and everything on it together while the words are said; the next one goes on from there. .to(matrix) goes to one, .reset() back. .matrix and .det may be read at every frame.
.at(x, y) is a place that goes along: .put(part), a link.`,
  example: `const p = plane(4), i = p.vector(1, 0, { as: 'first', show: true }), j = p.vector(0, 1, { as: 'second', show: true });
show(p);
say\`Two arrows, \${() => add(i)}one to the right \${() => add(j)}and one up.\`;
say\`\${() => p.apply([[1, 1], [0, 1]])}A shear leaves the first alone and pushes the second over.\`;
say\`\${() => p.to([[0, -1], [1, 0]])}A quarter turn moves them both.\`;`,
  colours: { first: 'green', second: 'red' },
  args: ['range'],
  sizes: false,
  sizesWhy: 'it takes the room that is there; leave size out',
  options: { to: ['d'], apply: ['d'], vector: ['as', 'state', 'label', 'show', 'from', 'digits'] },
  /** `steps` are all matrices of the film, `go` is how many of them have been applied. */
  hidden: ['steps', 'go'],
  props: { range: ['number', 5], steps: ['fixed', []], go: ['number', 0] },
  size: () => ({ w: 900, h: 640, min: [420, 360], max: [1728, 888] }),
  clip: (_pen, s) => ({ x: 0, y: 0, w: s.w, h: s.h }),
  live(_pen, s) {
    s.unit = Math.min(s.w, s.h) / 2 / s.range;
    s.m = this.entries;
    s.at = (x, y) => {
      const [across, up] = transform(s.m, [x, y]);
      return [s.w / 2 + across * s.unit, s.h / 2 - up * s.unit];
    };
  },
  draw(pen, s) {
    const moved = movedShare(s.m);
    pen.clip(0, 0, s.w, s.h, () => {
      drawStillGrid(pen, s, moved);
      if (moved > 0) {
        pen.group({ alpha: moved }, () => drawMovedGrid(pen, s, s.hue ? s.tone.line : 'blue.line'));
      }
    });
  },
  find(x, y) {
    if (typeof x === 'string') return this.kids.find((kid) => kid.tracks.label.target() === x);
    if (!numeric(x) || !numeric(y)) return null;
    const isThere = ({ def, tracks }) =>
      def === place.def && tracks.x.target() === x && tracks.y.target() === y;
    const had = this.kids.find(isThere);
    if (had) return had;
    const node = place(x, y);
    node.maker = this;
    this.setKids([...this.kids, node]);
    return node;
  },
  keys() {
    const { range } = this.now;
    const labels = this.kids.map((kid) => kid.tracks.label.target());
    return [
      `a place such as 1, 2 (it shows -${range} to ${range})`,
      ...labels.filter((label) => typeof label === 'string'),
    ];
  },
  settle(film, setClock) {
    const vectors = film.nodes.filter((node) => node.def === vector.def && node.homes.length);
    keepDigits(film, setClock, vectors);
    for (const node of vectors) {
      node.keeps = sameDigits(node.keeps);
      node.seat = 0;
    }
    chooseSides(film, setClock, vectors);
  },
  get: {
    /** The matrix at this moment, as [a, b, c, d]. */
    entries(s) {
      const i = Math.min(Math.floor(s.go + 1e-9), s.steps.length - 1);
      if (i < 0) return IDENTITY;
      const { from, to, way } = s.steps[i];
      const share = s.go - i;
      return share > 1 - 1e-9 ? to : multiply(way(share), from);
    },
    matrix() {
      const [a, b, c, d] = this.entries;
      return [
        [a, b],
        [c, d],
      ];
    },
    det() {
      return determinant(this.entries);
    },
  },
  verbs: {
    vector(x, y, options) {
      if (!numeric(x) || !numeric(y)) {
        const given = y === undefined ? quote(x) : `${quote(x)}, ${quote(y)}`;
        problem(`a vector needs two numbers, not ${given}`, 'write p.vector(2, 1)');
        return this.vector(1, 0, options);
      }
      const node = vector(x, y, options);
      if (options?.from?.def) options.from.used = true;
      node.owner = this;
      node.maker = this;
      node.seen.first = 0;
      this.setKids([...this.kids, node]);
      return node;
    },
    /** One matrix after another: each goes on from what the last one made. */
    apply(rows, options) {
      const matrix = readMatrix(rows);
      if (matrix)
        goTo(this, matrix, multiply(matrix, lastMatrix(this)), secondsIn(options, 'apply'));
      return this;
    },
    /** To a matrix, or with a number to another range. */
    to(goal, options) {
      if (typeof goal === 'number') return this.goThere({ range: goal }, options);
      const matrix = readMatrix(goal);
      if (!matrix) return this;
      const from = lastMatrix(this);
      const isFlat = Math.abs(determinant(from)) <= 1e-6;
      goTo(this, isFlat ? null : multiply(matrix, inverse(from)), matrix, secondsIn(options, 'to'));
      return this;
    },
    reset() {
      this.to([
        [1, 0],
        [0, 1],
      ]);
      for (const kid of this.kids) kid.reset();
      return this;
    },
    put(x, ...at) {
      return this.at(...at).put?.(x) ?? x;
    },
  },
});

/** The matrix that all steps so far lead to. */
function lastMatrix(plane) {
  return plane.tracks.steps.target().at(-1)?.to ?? IDENTITY;
}

/** The seconds that an author gives, or as long as the words about it. */
const secondsIn = (options, verb) => known(options, ['d'], `plane.${verb}()`).d ?? 'long';

/** Goes to `to` by multiplying with `matrix`; without one, straight from number to number. */
function goTo(plane, matrix, to, d) {
  const { film } = rig;
  const steps = plane.tracks.steps.target();
  const from = lastMatrix(plane);
  if (to.every((v, i) => Math.abs(v - from[i]) < 1e-9)) return;
  const next = matrix
    ? { from, to, way: wayTo(matrix) }
    : { from: IDENTITY, to, way: (p) => mixed(from, to, p) };
  // two in one place of the text follow each other
  const t = film ? Math.max(film.t, plane.readyAt, plane.tracks.go.end) : 0;
  plane.change('steps', [...steps, next], { t });
  plane.change('go', steps.length + 1, { t, d: film ? d : 0 });
}
