// Every verb of axes, of shapes and of their pieces, with a sample for each of its options.
import * as o from 'onword';
import { LOOK, untried, when } from './samples.js';

const { show, add, box, row } = o;

const onAxes = (make, before) => () => {
  const ax = o.axes({ x: [0, 5], y: [0, 5] });
  const z = box('z');
  show(row(ax, z));
  before?.(ax);
  const x = make(ax);
  if (x) add(x);
  return { x: x ?? ax, z, ax };
};
const drawn = (make) => () => {
  const g = o.shapes();
  const z = box('z');
  const w = g.square(1);
  const x = make(g);
  show(row(g, z));
  add(...[x, w].filter(Boolean));
  return { x: x ?? g, g, w, z };
};
const curve = (ax) => add(ax.curve((t) => t / 2));
const SHAPE = {
  ...LOOK,
  at: when({}, { at: [4, 1] }),
  corner: [4, 1],
  name: untried('it is for what onword says of the shape'),
  fill: 1,
};
const shapeVerbs = {
  label: [(c, p) => c.x.label('left', 'r', p), { as: 'good', size: 'xl' }],
  move: [(c) => c.x.move(1, 1)],
  moveTo: [(c) => c.x.moveTo(3, 3)],
  turn: [(c, p) => c.x.turn(40, p), { round: [0, 0] }],
  fill: [(c) => c.x.fill()],
  clear: [(c) => c.x.clear()],
  copy: [
    (c, p) => c.x.copy(p ?? { by: [1, 1] }),
    {
      turn: 30,
      round: when({ turn: 30 }, { round: [0, 0] }),
      by: [3, 1],
      at: [4, 4],
      corner: [4, 4],
      as: 'good',
      label: 'x',
      fill: 1,
      state: 'ghost',
    },
  ],
  minus: [(c, p) => add(c.x.minus(c.w, p)), { as: 'good', fill: 0, label: 'x' }],
  and: [(c, p) => add(c.x.and(c.w, p)), { as: 'good', fill: 0, label: 'x' }],
};

export const DRAWING_VERBS = {
  'custom place': [
    () => {
      const c = o.custom({
        w: 600,
        h: 400,
        name: 'pic',
        places: { p: [300, 200] },
        draw(pen) {
          pen.rect(10, 10, 50, 50, { fill: 'blue' });
        },
      });
      show(c);
      return { x: c.at('p') };
    },
    { put: [(c) => c.x.put(box('new'))] },
  ],
  axes: [
    onAxes(() => null, curve),
    {
      curve: [
        (c, p) => add(c.ax.curve((t) => 4 - t / 2, p)),
        {
          ...LOOK,
          upTo: 2,
          keep: untried('needs a value that goes back: see the pieces'),
          from: 1,
          to: 3,
          smooth: untried('goes with points: see the pieces'),
          dashed: true,
        },
      ],
      level: [(c, p) => add(c.ax.level(4, 'top', p)), { ...LOOK, dashed: false }],
      dot: [
        (c, p) => add(c.ax.dot(3, p)),
        {
          ...LOOK,
          x: untried('it is the first argument'),
          y: 4,
          on: untried('needs a second curve'),
          show: 'x',
          drop: true,
          hollow: true,
          digits: when({ show: 'x' }, { digits: 1 }),
        },
      ],
      line: [
        (c, p) => add(c.ax.line([1, 1], [3, 2], p)),
        { ...LOOK, show: 'slope', digits: when({ show: 'slope' }, { digits: 0 }), dashed: true },
      ],
      step: [
        (c, p) => add(c.ax.step([1, 1], [3, 2.5], p)),
        { as: 'good', state: 'ghost', across: 'one', up: 'two', digits: 0 },
      ],
      steps: [
        (c, p) => add(c.ax.steps([1, 2, 3], p)),
        { as: 'good', state: 'ghost', across: 'one', up: 'two', digits: 0 },
      ],
      span: [(c, p) => add(c.ax.span(1, 3, p)), { ...LOOK, on: 'y' }],
      area: [
        (c, p) => add(c.ax.area(1, 3.5, p)),
        {
          ...LOOK,
          show: 'total',
          digits: when({ show: 'total' }, { digits: 0 }),
          under: untried('it is the only curve'),
          over: untried('needs a second curve'),
        },
      ],
      points: [
        (c, p) =>
          add(
            c.ax.points(
              [
                [1, 1],
                [2, 3],
              ],
              p,
            ),
          ),
        LOOK,
      ],
      put: [(c) => c.ax.put(o.icon('car'), 1, 1)],
      to: [(c, p) => c.ax.to({ x: [0, 9] }, p), { d: 3 }],
    },
  ],
  'axes curve': [onAxes((ax) => ax.curve((t) => t / 2)), { to: [(c) => c.x.to((t) => 4 - t)] }],
  'axes level': [onAxes((ax) => ax.level(2, 'x')), { to: [(c) => c.x.to(4)] }],
  'axes dot': [onAxes((ax) => ax.dot(2), curve), { to: [(c) => c.x.to(4)] }],
  'axes line': [onAxes((ax) => ax.line([1, 1], [3, 2])), { to: [(c) => c.x.to([0, 0], [4, 4])] }],
  'axes step': [onAxes((ax) => ax.step([1, 1], [3, 2])), { to: [(c) => c.x.to([0, 0], [4, 4])] }],
  'axes area': [onAxes((ax) => ax.area(1, 3), curve), { to: [(c) => c.x.to(0, 4)] }],
  'axes points': [onAxes((ax) => ax.points([[1, 1]])), { to: [(c) => c.x.to([[2, 2]])] }],
  shapes: [
    drawn(() => null),
    {
      circle: [(c, p) => add(c.x.circle(2, p)), SHAPE],
      square: [(c, p) => add(c.x.square(2, p)), SHAPE],
      rect: [(c, p) => add(c.x.rect(2, 3, p)), SHAPE],
      polygon: [
        (c, p) =>
          add(
            c.x.polygon(
              [
                [0, 0],
                [4, 0],
                [0, 3],
              ],
              p,
            ),
          ),
        SHAPE,
      ],
      segment: [
        (c, p) => add(c.x.segment([0, 0], [3, 1], p)),
        { ...SHAPE, fill: untried('a line has no face') },
      ],
      sector: [(c, p) => add(c.x.sector(2, 0, 90, p)), SHAPE],
      tiles: [(c, p) => add(c.x.tiles([1, 2, 3], p)), SHAPE],
      write: [
        (c, p) => add(c.x.write('x = 1', [1, 1], p)),
        {
          as: 'good',
          state: 'ghost',
          size: 'xl',
          at: [4, 1],
          corner: [4, 1],
          name: untried('it is for what onword says of it'),
        },
      ],
    },
  ],
  'shapes square': [
    drawn((g) => g.square(3)),
    { ...shapeVerbs, to: [(c) => c.x.to(2, 2)], cut: [(c, p) => c.x.cut(4, p), { down: true }] },
  ],
  'circle in slices': [drawn((g) => g.circle(2).cut(8).open()), {}],
  'circle in slices that are laid out': [drawn((g) => g.circle(2).cut(8).open().lay()), {}],
  'shapes circle': [
    drawn((g) => g.circle(2)),
    {
      ...shapeVerbs,
      label: [(c, p) => c.x.label('radius', 'r', p), { as: 'good', size: 'xl' }],
      cut: [(c) => c.x.cut(8)],
      open: [
        (c) => {
          c.x.cut(8);
          c.x.open();
        },
      ],
      to: [(c) => c.x.to(3)],
    },
  ],
  'shapes polygon': [
    drawn((g) =>
      g.polygon([
        [0, 0],
        [3, 0],
        [0, 4],
      ]),
    ),
    shapeVerbs,
  ],
};
