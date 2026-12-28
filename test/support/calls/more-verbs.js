// Verbs of links, layouts and all that shows words, numbers or time, with a sample for each option.
import * as o from 'onword';
import { beside, LOOK, untried, when } from './samples.js';

const { show, add, box, row, col, link } = o;

export const MORE_VERBS = {
  'link that is not shown': [
    () => {
      const [a, z] = [box('a'), box('b')];
      show(row(a, z));
      return { x: link(a, z), z };
    },
    {
      ...Object.fromEntries(
        ['as', 'out', 'back', 'mark', 'hold', 'drop', 'focus', 'remove'].map((verb) => [
          verb,
          [(c) => add(c.x)], // of the line alone there is nothing to be seen yet
        ]),
      ),
      send: [(c, p) => c.x.send('hi', p), { stay: true }],
      reply: [(c, p) => c.x.reply('hi', p), { stay: true }],
    },
  ],
  link: [
    () => {
      const [x0, z] = [box('a'), box('b')];
      const k = box('k');
      show(row(x0, z, k));
      const x = link(x0, z);
      add(x);
      return { x, z, k, x0 };
    },
    {
      send: [
        (c, p) => c.x.send('hi', p),
        {
          as: 'good',
          locked: true,
          stay: untried('the line is there already: see the next one'),
          refused: true,
          lost: true,
        },
      ],
      reply: [
        (c, p) => c.x.reply('hi', p),
        {
          as: 'good',
          locked: true,
          stay: untried('the line is there already: see the next one'),
          refused: true,
          lost: true,
        },
      ],
      flow: [
        (c, p) => c.x.flow(2, p),
        {
          as: 'good',
          served: 1,
          refused: true,
          size: 'm',
          d: untried('a rate changes softly: seen from the second .flow() on'),
        },
      ],
      cut: [(c) => c.x.cut()],
      mend: [
        (c) => {
          c.x.cut();
          c.x.mend();
        },
      ],
      swap: [(c) => c.x.swap(c.z, c.k)],
    },
  ],
  row: [
    () => {
      const [a, b, z] = [box('a'), box('b'), box('z')];
      const x = row(a, b);
      show(col(x, z));
      return { x, a, b, z, f: box('f') };
    },
    {
      add: [
        (c, p) => c.x.add(...[c.f, p].filter(Boolean)),
        { from: 'z', copy: when({ from: 'z' }, { copy: true }), before: 'a' },
      ],
      insert: [
        (c, p) => c.x.insert(...[1, c.f, p].filter(Boolean)),
        { from: 'z', copy: when({ from: 'z' }, { copy: true }) },
      ],
      remove: [(c) => c.x.remove(c.a)],
      swap: [
        (c, p) => c.x.swap(c.a, c.f, p),
        { from: 'z', copy: when({ from: 'z' }, { copy: true }) },
      ],
      fold: [(c) => c.x.fold()],
      unfold: [
        (c) => {
          c.x.fold();
          c.x.unfold();
        },
      ],
    },
  ],
  lanes: [
    beside(() =>
      o.lanes(
        [
          ['web', [0, 5, 'runs']],
          ['db', [2, 9, 'waits']],
        ],
        { to: 20, now: 12 },
      ),
    ),
    {
      bar: [
        (c, p) => c.x.bar('web', 10, 11.5, 'more', p),
        {
          as: 'good',
          ends: 'x',
          ahead: untried('the bar is over: see the next one'),
          state: 'ghost',
        },
      ],
    },
  ],
  'lanes with a bar that lasts': [
    beside(() =>
      o.lanes(
        [
          ['web', [0, 5, 'runs']],
          ['db', [2, 9, 'waits']],
        ],
        { to: 20, now: 12 },
      ),
    ),
    {
      bar: [(c, p) => c.x.bar('web', 10, 15, 'more', p), { ahead: true }],
    },
  ],
  histogram: [
    beside(() => o.histogram({ from: 0, to: 4, step: 1, data: [1, 2, 2] })),
    {
      drop: [(c) => c.x.drop(3.5)],
      span: [(c, p) => c.x.span(1, 3, 'x', p), { as: 'good' }],
      to: [(c, p) => c.x.to([1, 1, 3, 2], p), { d: 3 }],
    },
  ],
  ruler: [
    beside(() => o.ruler({ from: 0, to: 10, now: 3 })),
    {
      to: [(c, p) => c.x.to(6, p), { d: 3 }],
      put: [(c) => c.x.put(o.icon('car'), 5)],
      event: [(c, p) => c.x.event(5, 'x', p), { as: 'good', state: 'ghost' }],
      span: [(c, p) => c.x.span(5, 7, 'x', p), { as: 'good', state: 'ghost' }],
    },
  ],
  plane: [
    beside(() => {
      const x = o.plane(4);
      add(x.vector(1, 2));
      return x;
    }),
    {
      vector: [
        (c, p) => add(c.x.vector(2, 1, p)),
        { ...LOOK, show: true, from: [1, 1], digits: when({ show: true }, { digits: 1 }) },
      ],
      apply: [
        (c, p) =>
          c.x.apply(
            [
              [2, 0],
              [0, 1],
            ],
            p,
          ),
        { d: 3 },
      ],
      to: [
        (c, p) =>
          c.x.to(
            [
              [2, 0],
              [0, 1],
            ],
            p,
          ),
        { d: 3 },
      ],
      put: [(c) => c.x.put(o.icon('car'), 1, 1)],
      reset: [
        (c) => {
          c.x.apply([
            [2, 0],
            [0, 1],
          ]);
          c.x.reset();
        },
      ],
    },
  ],
  system: [
    () => {
      const x = o.system(
        'a to b',
        {
          a: { runs: ['one', 'two'] },
          b: { holds: { place: 'x' } },
          c: { icon: 'queue', holds: 2 },
          z: { holds: { last: 'y' } },
        },
        { ways: { one: 'place', place: 'c', c: 'z' } },
      );
      show(x);
      x.run('one');
      return { x, place: x.at('place'), z: x.at('z') };
    },
    {
      run: [(c, p) => c.x.run('one', 'new', p), { as: 'good', state: 'ghost' }],
      send: [
        (c, p) => c.x.send('x', ['place', 'c'], p),
        { as: 'good', state: 'ghost', copy: true },
      ],
      add: [
        (c, p) => c.x.add('more', p ?? { in: 'b' }),
        {
          in: untried('all the others are beside it'),
          from: when({ in: 'b' }, { from: 'two' }),
          between: ['c', 'z'],
          holds: when({ in: 'b' }, { holds: 'v' }),
          runs: when({ between: ['c', 'z'] }, { runs: ['go'] }),
          icon: when({ between: ['c', 'z'] }, { icon: 'server' }),
          as: when({ between: ['c', 'z'] }, { as: 'good' }),
        },
      ],
      reset: [(c) => c.x.reset()],
    },
  ],
  board: [
    () => {
      const x = o.board({
        a: { at: [1, 1], runs: ['one', 'two'] },
        b: { at: [2, 1], holds: ['place'] },
        'a -> b': {},
      });
      show(x);
      x.to({ b: { sub: 'now' }, 'a -> b': { state: 'no' } });
      return { x };
    },
    {
      to: [
        (c, p) => c.x.to({ x: { card: 'job', in: 'place' }, a: { ran: 1 } }, p),
        { move: { x: 'a' }, d: 3, sound: untried('it is heard, and not seen') },
      ],
      jump: [
        (c, p) => c.x.jump({ a: { state: 'no' }, b: { sub: 'later' } }, p),
        { d: 3, from: 'here', sound: untried('it is heard, and not seen') },
      ],
      only: [(c, p) => show(c.x.only(['b'], p)), { letters: 1, like: 'x' }],
      reset: [(c) => c.x.reset()],
    },
  ],
  timeline: [
    () => {
      const x = o.timeline({ a: [0, 6, 'x'], b: [2, 9, 'y'] }, { to: 10, now: 3 });
      show(x);
      x.to({ now: 5, c: { line: 5, rows: ['a'] } });
      return { x };
    },
    {
      to: [
        (c, p) => c.x.to({ now: 8, a: { end: 'done' } }, p),
        { d: 3, sound: untried('it is heard, and not seen') },
      ],
      jump: [(c, p) => c.x.jump({ b: { bars: [1, 4, 'z'] } }, p), { from: 'here' }],
      reset: [(c) => c.x.reset()],
    },
  ],
  'system place': [
    () => {
      const s = o.system('a to b', { a: { runs: ['one'] }, b: { holds: { place: 'x' } } });
      show(s);
      return { x: s.at('place'), z: s.at('a') };
    },
    { to: [(c, p) => c.x.to('y', p), { as: 'good', state: 'ghost', d: 3 }] },
  ],
  'system thing': [
    () => {
      const s = o.system('a to b', { a: { runs: ['one'] }, b: { holds: { place: 'x' } } });
      show(s);
      return { x: s.at('a'), z: s.at('b') };
    },
    {},
  ],
  sequence: [
    () => {
      const [a, b, z] = [box('a'), box('b'), box('z')];
      show(row(a, b, z));
      const x = o.sequence([a, b, z]);
      show(x);
      return { x, a, b, z };
    },
    {
      message: [
        (c, p) => c.x.message(c.a, c.b, 'hi', p),
        { as: 'good', locked: true, lost: true, back: true },
      ],
      reply: [
        (c, p) => {
          c.x.message(c.a, c.b, 'hi');
          c.x.reply('yes', p);
        },
        { as: 'good', locked: true, lost: true },
      ],
      note: [(c, p) => c.x.note(c.a, 'hm', p), { as: 'good' }],
    },
  ],
  terminal: [
    beside(() => {
      const t = o.terminal('t');
      t.print('y z');
      return t;
    }),
    {
      run: [(c) => c.x.run('ls', 'x')],
      print: [(c) => c.x.print('x')],
      reset: [
        (c) => {
          c.x.print('x');
          c.x.reset();
        },
      ],
    },
  ],
  code: [
    beside(() => o.code('js', 'let a = 1;')),
    { to: [(c) => c.x.to('let b = 1;')], type: [(c) => c.x.type()] },
  ],
  text: [
    beside(() => o.text('some words')),
    { to: [(c) => c.x.to('other words')], type: [(c) => c.x.type()] },
  ],
  number: [
    beside(() => o.number(5)),
    {
      to: [(c) => c.x.to(9)],
      type: [(c) => c.x.type()],
      run: [(c) => c.x.run(9)],
      flow: [(c) => c.x.flow(2)],
    },
  ],
  formula: [
    beside(() => o.formula('a * b = c * b')),
    { to: [(c) => c.x.to('a = c')], cancel: [(c) => c.x.cancel('b')] },
  ],
  brace: [
    () => {
      const [a, b] = [box('a'), box('b')];
      show(row(a, b));
      const x = o.brace(a, 'words');
      add(x);
      return { x, a, b, z: b };
    },
    { over: [(c) => c.x.over(c.b)], to: [(c) => c.x.to('other')] },
  ],
  custom: [
    beside(() =>
      o.custom({
        w: 200,
        h: 100,
        name: 'c',
        state: { u: 0 },
        draw(pen, s) {
          pen.rect(0, 0, 50 + 100 * s.u, 80, { fill: 'blue' });
        },
      }),
    ),
    { to: [(c) => c.x.to({ u: 1 })] },
  ],
  cell: [
    () => {
      const l = o.cells(4);
      const z = box('z');
      show(row(l, z));
      l.empty();
      return { x: l.at(1), z };
    },
    {
      fill: [(c) => c.x.fill()],
      empty: [
        (c) => {
          c.x.fill();
          c.x.empty();
        },
      ],
    },
  ],
};
