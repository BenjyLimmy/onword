// Every piece that an author gets from a part, with a sample for each of its options.
import * as o from 'onword';
import { onAxes, when } from './samples.js';

const { show, say, add, row, value } = o;

export const PIECES = {
  'axes.curve': [
    onAxes((ax, p) => ax.curve((x) => x / 2, p)),
    {
      upTo: 2,
      keep: when({}, { keep: false }, (q) => {
        const v = value(5);
        const x = onAxes((ax, p) => ax.curve((t) => t / 2, { upTo: v, ...p }))(q);
        say`one ${() => v.to(1)}two three four.`;
        return x;
      }),
      from: 1,
      to: 3,
      dashed: true,
      smooth: when(
        {},
        { smooth: true },
        onAxes((ax, p) =>
          ax.curve(
            [
              [0, 1],
              [2, 4],
              [4, 0],
            ],
            p,
          ),
        ),
      ),
    },
  ],
  'axes.level': [onAxes((ax, p) => ax.level(2, 'top', p)), { dashed: false }],
  'axes.dot': [
    onAxes(
      (ax, p) => ax.dot(2.5, p),
      (ax) => add(ax.curve((x) => x / 2)),
    ),
    {
      y: 4,
      show: 'x',
      drop: true,
      hollow: true,
      digits: when({ show: 'x' }, { digits: 0 }),
    },
  ],
  'axes.line': [
    onAxes((ax, p) => ax.line([1, 1], [3, 2], p)),
    { show: 'slope', digits: when({ show: 'slope' }, { digits: 0 }), dashed: true },
  ],
  'axes.step': [
    onAxes((ax, p) => ax.step([1, 1], [3, 2.5], p)),
    { across: 'one', up: 'two', digits: 0 },
  ],
  'axes.steps': [
    onAxes(
      (ax, p) => ax.steps([1, 2, 3], p),
      (ax) => add(ax.curve((x) => x / 2)),
    ),
    { across: 'one', up: 'two', digits: 0 },
  ],
  'axes.span': [onAxes((ax, p) => ax.span(1, 3, p)), { on: 'y' }],
  'axes.area': [
    onAxes(
      (ax, p) => ax.area(1, 3.5, p),
      (ax) => add(ax.curve((x) => x / 2)),
    ),
    { show: 'total', digits: when({ show: 'total' }, { digits: 0 }) },
  ],
  'axes.points': [
    onAxes((ax, p) =>
      ax.points(
        [
          [1, 1],
          [2, 3],
        ],
        p,
      ),
    ),
    {},
  ],
  'list item': [
    (p) => {
      const l = o.list(['a', 'b']);
      show(l);
      l.at(1).set(p ?? {});
      return l.at(1);
    },
    {},
  ],
  cell: [
    () => {
      const l = o.cells(4);
      show(l);
      return l.at(1);
    },
    {},
  ],
  'cell filled': [
    () => {
      const l = o.cells(4);
      l.fill(4, { as: 'bad' });
      show(l);
      return l.at(1);
    },
    {},
  ],
  'cell with icon': [
    () => {
      const l = o.cells(4, { icon: 'server' });
      show(l);
      return l.at(1);
    },
    {},
  ],
  'cells piece': [
    () => {
      const l = o.cells(4);
      show(l);
      return l.at([1, 2]);
    },
    {},
  ],
  'graph node': [
    () => {
      const l = o.graph({ a: ['b'] });
      show(l);
      return l.at('a');
    },
    {},
  ],
  'graph line': [
    () => {
      const l = o.graph({ a: ['b'] });
      show(l);
      return l.at('a', 'b');
    },
    {},
  ],
  'graph row name': [
    () => {
      const l = o.graph({ a: ['b'] }, { rows: { main: 'a' } });
      show(l);
      return l.kids.find((k) => k.def.name === 'row name');
    },
    {},
  ],
  bar: [
    () => {
      const l = o.bars({ a: 3, b: 2 });
      show(l);
      return l.at('a');
    },
    {},
  ],
  'histogram step': [
    () => {
      const l = o.histogram({ from: 0, to: 4, step: 1, data: [1, 2, 2] });
      show(l);
      return l.at(1);
    },
    {},
  ],
  'histogram span': [
    () => {
      const l = o.histogram({ from: 0, to: 4, step: 1, data: [1, 2, 2] });
      show(l);
      return l.span(1, 3, 'x');
    },
    {},
  ],
};
