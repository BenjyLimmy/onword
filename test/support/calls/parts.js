// Every part of the library, with a sample for each of its options.
import * as o from 'onword';
import { on, when } from './samples.js';

const { show, add, box, row, col, link } = o;

/** Two that hold things of other sizes: only lined up do these stand level. */
const holders = (outer, inner) => (options) =>
  on(
    outer(
      inner(o.text('one'), box('two', { size: 'xl' })),
      inner(box('three', { size: 'xl' }), o.text('four')),
      ...[options].filter(Boolean),
    ),
  );
const unevenCols = holders(row, col);
const unevenRows = holders(col, row);

export const PARTS = {
  box: [
    (p) => on(box('web', p)),
    {
      icon: 'house',
      sub: 'second',
      beside: when({ icon: 'house' }, { beside: true }),
    },
  ],
  icon: [(p) => on(o.icon('house', p)), {}],
  text: [
    (p) => on(o.text('some words', p)),
    {
      align: when({}, { align: 'left' }, (q) => on(o.text('some words\nin two', q))),
      typed: 0.5,
    },
  ],
  number: [(p) => on(o.number(5.25, p)), { unit: 'm', digits: 0, typed: 0.5 }],
  cells: [
    (p) => on(o.cells(6, p)),
    {
      columns: 2,
      rows: 2,
      count: 'servers',
      icon: 'server',
      mostAt: 3,
      mostOn: 1,
      leastAt: 3,
      leastOn: 1,
    },
  ],
  list: [
    (p) => on(o.list(['a', 'b', 'c'], p)),
    { across: true, up: true, columns: 2, index: 0, capacity: 6 },
  ],
  code: [(p) => on(o.code('js', 'let a = 1;\nlet b = 2;', p)), { typed: 0.5 }],
  terminal: [
    (p) => {
      const t = o.terminal('web', p);
      t.run('ls', 'a\nb');
      return on(t);
    },
    { prompt: '#', rows: 4, wide: 60, scroll: 1 },
  ],
  table: [
    (p) =>
      on(
        o.table(
          ['name', 'n'],
          [
            ['ivy', 2],
            ['bob', 1],
          ],
          p,
        ),
      ),
    {},
  ],
  bars: [(p) => on(o.bars({ a: 3.5, b: 2 }, p)), { unit: 'm', max: 9, digits: 0 }],
  histogram: [
    (p) => on(o.histogram({ from: 0, to: 4, step: 1, data: [1, 2, 2], ...p })),
    { unit: 'ms', counts: true, step: 2, from: -2, to: 6 },
  ],
  formula: [(p) => on(o.formula('a = b', p)), { form: 0 }],
  graph: [
    (p) => on(o.graph({ a: ['b', 'c'], b: ['d'] }, p)),
    {
      direction: 'down',
      align: 'start',
      arrows: false,
      rows: { main: 'b' },
      nodes: { a: { icon: 'house' } },
    },
  ],
  tree: [
    (p) => on(o.tree('a', ['b', 'c'], p)),
    {
      direction: 'right',
      align: 'start',
      arrows: false,
      rows: { main: 'b' },
      nodes: { a: { icon: 'house' } },
    },
  ],
  ruler: [
    (p) => {
      const r = o.ruler({ from: 0, to: 6, ...p });
      r.span(1, 3, 'x');
      return on(r);
    },
    { unit: 'm', ticks: false, now: 2, from: 1, to: 9 },
  ],
  lanes: [
    (p) =>
      on(
        o.lanes(
          [
            ['web', [0, 5, 'runs']],
            ['db', [2, 9, 'waits']],
          ],
          { to: 10, ...p },
        ),
      ),
    { from: -5, to: 20, unit: 's', now: 3 },
  ],
  plane: [
    (p) => {
      const r = o.plane(3, p);
      on(r);
      add(r.vector(1, 2));
      return r;
    },
    {},
  ],
  axes: [
    (p) => {
      const r = o.axes({ x: [0, 5], y: [0, 5], ...p });
      on(r);
      add(r.curve((x) => x / 2));
      return r;
    },
    {
      x: [0, 9],
      y: [0, 9],
      xLabel: 'time',
      yLabel: 'height',
      xUnit: 's',
      yUnit: 'm',
      ticks: false,
      frame: 'ground',
      xTicks: [1, 2],
      yTicks: [1, 2],
      wide: true,
    },
  ],
  shapes: [
    (p) => {
      const g = o.shapes(p);
      on(row(g));
      add(g.square(3));
      return g;
    },
    {},
  ],
  system: [
    (p) => {
      const x = o.system(
        'a to b',
        {
          a: { icon: 'server', runs: ['one', 'two'] },
          b: { icon: 'database', holds: { place: 'x' } },
          c: { icon: 'queue', holds: 2 },
        },
        { ways: { one: 'place', b: 'c' }, ...p },
      );
      show(x);
      return x;
    },
    { sub: 'so', ways: { one: 'c' } },
  ],
  timeline: [
    (p) =>
      on(
        o.timeline(
          {
            a: [2, 6, 'x'],
            b: [
              [1, 3],
              [3, 9, 'y'],
            ],
            c: { line: 4 },
          },
          p,
        ),
      ),
    { from: -3, to: 12, unit: 's', ticks: [0, 5], now: 3 },
  ],
  board: [
    (p) => {
      const x = o.board({
        a: { at: [1, 1], runs: ['one', 'two'] },
        b: { at: [2, 1], holds: ['place'] },
        'a -> b': {},
        ...p,
      });
      show(x);
      return x;
    },
    {},
  ],
  sequence: [
    (p) => {
      const [a, b] = [box('a'), box('b')];
      show(row(a, b));
      const s = o.sequence([a, b], p);
      s.message(a, b, 'hi');
      show(s);
      return s;
    },
    { rows: 8 },
  ],
  row: [
    (p) =>
      on(
        row(
          ...[
            box('a'),
            o.text('b'),
            o.custom({
              w: 100,
              h: 400,
              name: 'c',
              draw(pen) {
                pen.rect(0, 0, 100, 400, { fill: 'blue' });
              },
            }),
            p,
          ].filter(Boolean),
        ),
      ),
    { gap: 'none', align: 'end', lined: when({}, { lined: true }, unevenCols), folded: 1 },
  ],
  col: [
    (p) => on(col(...[box('a'), o.text('longer words'), p].filter(Boolean))),
    { gap: 'none', align: 'end', lined: when({}, { lined: true }, unevenRows), folded: 1 },
  ],
  grid: [
    (p) => on(o.grid(2, ...[box('a'), box('b'), box('c'), p].filter(Boolean))),
    { gap: 'none', columns: 3, folded: 1 },
  ],
  over: [(p) => on(o.over(...[o.cells(4), o.text('x'), p].filter(Boolean))), { folded: 1 }],
  custom: [
    (p) =>
      on(
        o.custom({
          w: 300,
          h: 200,
          name: 'pic',
          state: { u: 0 },
          draw(pen, s) {
            pen.rect(10, 10, 50 + 100 * s.u, 80, { fill: 'blue' });
          },
          ...p,
        }),
      ),
    {},
  ],
  link: [
    (p) => {
      const [a, b] = [box('a'), box('b')];
      show(row(a, b));
      const l = link(...[a, b, p].filter(Boolean));
      add(l);
      return l;
    },
    { dashed: true, broken: 1, from: 'top', to: 'top' },
  ],
  brace: [
    (p) => {
      const a = box('a');
      show(row(a, box('b')));
      const b = o.brace(...[a, 'words', p].filter(Boolean));
      add(b);
      return b;
    },
    { side: 'top', text: 'x', over: 0 },
  ],
};
