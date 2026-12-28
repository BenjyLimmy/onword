// Every verb of the parts, with a sample for each of its options. A sample gets `c`: the part `x`, and `z`, which stands beside it.
import * as o from 'onword';
import { beside, GIVEN, untried, when } from './samples.js';

const { box } = o;

/** What every part has. */
export const COMMON_VERBS = {
  mark: [(c, p) => c.x.mark(p), { hold: true }],
  hold: [
    (c, p) => c.x.hold(box('held'), p),
    { side: 'top', from: 'z', copy: when({ from: 'z' }, { copy: true }) },
  ],
  drop: [
    (c) => {
      c.x.hold(box('held'));
      c.x.drop();
    },
  ],
  as: [(c) => c.x.as('good')],
  out: [(c) => c.x.out()],
  back: [
    (c) => {
      c.x.out();
      c.x.back();
    },
  ],
  focus: [(c, p) => o.focus(...[c.x, p].filter(Boolean)), { hold: true }],
  layOn: [(c) => c.x.layOn(c.z)],
  liftOff: [
    (c) => {
      c.x.layOn(c.z);
      c.x.liftOff();
    },
  ],
  remove: [(c) => o.remove(c.x)],
};

export const VERBS = {
  list: [
    beside(() => o.list(['c', 'a', 'b'], { index: 1, capacity: 6 })),
    {
      push: [(c, p) => c.x.push('d', p), GIVEN],
      insert: [(c, p) => c.x.insert(1, 'd', p), GIVEN],
      pop: [(c) => c.x.pop()],
      shift: [(c) => c.x.shift()],
      to: [(c, p) => c.x.to(['c', 'a', 'b', 'd'], p), GIVEN],
      keep: [(c) => c.x.keep([1, 2])],
      sort: [(c) => c.x.sort()],
      swap: [(c) => c.x.swap(1, 2)],
      walk: [(c) => c.x.walk(2)],
      put: [
        (c, p) => c.x.put('job 4', p),
        {
          as: when({ at: 5 }, { as: 'good' }),
          at: 5,
          from: when({ at: 5 }, { from: 'z' }),
          copy: when({ at: 5, from: 'z' }, { copy: true }),
        },
      ],
      split: [(c) => c.x.split(1)],
    },
  ],
  table: [
    beside(() =>
      o.table(
        ['name', 'n'],
        [
          ['ivy', 2],
          ['bob', 1],
        ],
      ),
    ),
    {
      push: [(c, p) => c.x.push(['d', 3], p), GIVEN],
      insert: [(c, p) => c.x.insert(1, ['d', 3], p), GIVEN],
      pop: [(c) => c.x.pop()],
      shift: [(c) => c.x.shift()],
      to: [
        (c, p) =>
          c.x.to(
            [
              ['ivy', 2],
              ['bob', 1],
              ['d', 3],
            ],
            p,
          ),
        GIVEN,
      ],
      keep: [(c) => c.x.keep([1])],
      sort: [(c) => c.x.sort('name')],
      swap: [(c) => c.x.swap(1, 2)],
      walk: [(c) => c.x.walk(2)],
      copy: [
        (c) => {
          const t = c.x.copy(1);
          c.z.hold?.(t);
        },
      ],
    },
  ],
  bars: [
    beside(() => o.bars({ a: 3, b: 2 })),
    {
      push: [(c, p) => c.x.push({ d: 4 }, p), GIVEN],
      insert: [(c, p) => c.x.insert(1, { d: 4 }, p), GIVEN],
      pop: [(c) => c.x.pop()],
      shift: [(c) => c.x.shift()],
      to: [(c, p) => c.x.to({ a: 3, b: 2, d: 3 }, p), GIVEN],
      keep: [(c) => c.x.keep(['a'])],
      sort: [(c) => c.x.sort()],
      swap: [(c) => c.x.swap(1, 2)],
      walk: [(c) => c.x.walk(2)],
    },
  ],
  cells: [
    beside(() => {
      const x = o.cells(9);
      x.empty();
      x.fill(5);
      return x;
    }),
    {
      keep: [(c) => c.x.keep([1, 2])],
      most: [(c, p) => c.x.most(3, p), { as: 'good' }],
      least: [(c, p) => c.x.least(1, p), { as: 'good' }],
      fill: [(c, p) => c.x.fill(9, p), { as: 'good', order: 'scatter', except: [7] }],
      empty: [(c, p) => c.x.empty(p), { order: 'scatter' }],
      to: [(c) => c.x.to(4)],
      part: [(c, p) => c.x.part(3, p), { wall: true }],
    },
  ],
  graph: [
    beside(() => o.graph({ a: ['b', 'c'], b: ['d'] })),
    {
      row: [(c) => c.x.row('main', ['a'])],
      add: [
        (c, p) => c.x.add('e', p ?? { from: 'a' }),
        {
          to: when({ from: 'a' }, { to: 'd' }),
          label: when({ from: 'a' }, { label: 'x' }),
          dashed: when({ from: 'a' }, { dashed: true }),
          as: when({ from: 'a' }, { as: 'good' }),
          state: when({ from: 'a' }, { state: 'ghost' }),
          icon: when({ from: 'a' }, { icon: 'house' }),
          straight: when({ from: 'a' }, { straight: true }),
          between: untried(
            'it takes the line between two nodes, and is one more way to write from and to',
          ),
          copy: untried('it goes with a part that is given'),
          from: untried('every other sample has it'),
        },
      ],
      connect: [(c, p) => c.x.connect('c', 'd', p), { label: 'x', dashed: true, as: 'good' }],
      disconnect: [(c) => c.x.disconnect('a', 'c')],
      remove: [(c) => c.x.remove('c')],
      split: [(c) => c.x.split('b', ['b1', 'b2'])],
      close: [
        (c) => {
          c.x.open('b', o.graph({ p: ['q'] }));
          c.x.close('b');
        },
      ],
      open: [(c) => c.x.open('b', o.graph({ p: ['q'] }))],
      move: [
        (c, p) => c.x.move('d', { from: 'c', ...p }),
        {
          leave: true,
          as: 'good',
          names: untried('it is for a split node'),
          from: untried('every sample has it'),
        },
      ],
      renew: [(c) => c.x.renew()],
      walk: [(c, p) => c.x.walk(['a', 'b'], p), { as: 'good' }],
      send: [
        (c, p) => c.x.send('hi', ['a', 'b'], p),
        { as: 'good', locked: true, refused: true, lost: true },
      ],
      reset: [
        (c) => {
          c.x.remove('c');
          c.x.reset();
        },
      ],
    },
  ],
};
