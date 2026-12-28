// Pieces of texts, tables, time lines, shapes and drawings, with a sample for each of their options.
import * as o from 'onword';
import { figure, untried, when } from './samples.js';

const { show, add, box, row } = o;

export const MORE_PIECES = {
  'word in box': [
    () => {
      const l = box('two words');
      show(l);
      return l.at('two');
    },
    {},
  ],
  'word in text': [
    () => {
      const l = o.text('two words');
      show(l);
      return l.at('two');
    },
    {},
  ],
  'icon in box': [
    () => {
      const l = box('a', { icon: 'house' });
      show(l);
      return l.at('icon');
    },
    {},
  ],
  'code piece': [
    () => {
      const l = o.code('js', 'let a = 1;');
      show(l);
      return l.at('a');
    },
    {},
  ],
  'code line': [
    () => {
      const l = o.code('js', 'let a = 1;\nlet b = 2;');
      show(l);
      return l.at(2);
    },
    {},
  ],
  'terminal line': [
    () => {
      const l = o.terminal('t');
      l.run('ls', 'x y\nz');
      show(l);
      return l.at(2);
    },
    {},
  ],
  'terminal text': [
    () => {
      const l = o.terminal('t');
      l.run('ls', 'x y\nz');
      show(l);
      return l.at('y');
    },
    {},
  ],
  'table row': [
    () => {
      const l = o.table(
        ['name', 'n'],
        [
          ['ivy', 2],
          ['bob', 1],
        ],
      );
      show(l);
      return l.at(1);
    },
    {},
  ],
  'table word': [
    () => {
      const l = o.table(
        ['name', 'n'],
        [
          ['ivy', 2],
          ['bob', 1],
        ],
      );
      show(l);
      return l.at('ivy');
    },
    {},
  ],
  'table column': [
    () => {
      const l = o.table(
        ['name', 'n'],
        [
          ['ivy', 2],
          ['bob', 1],
        ],
      );
      show(l);
      return l.at('name');
    },
    {},
  ],
  'formula term': [
    () => {
      const l = o.formula('a = b');
      show(l);
      return l.at('a');
    },
    {},
  ],
  'formula stretch': [
    () => {
      const l = o.formula('ab = b');
      show(l);
      return l.at('ab');
    },
    {},
  ],
  'lanes row': [
    () => {
      const l = o.lanes([['web', [0, 5, 'runs']]], { to: 10 });
      show(l);
      return l.at('web');
    },
    {},
  ],
  'lanes bar': [
    () => {
      const l = o.lanes([['web', [0, 5, 'runs']]], { to: 10 });
      show(l);
      return l.at('web').at(1);
    },
    {},
  ],
  'ruler event': [
    () => {
      const l = o.ruler({ from: 0, to: 6 });
      const e = l.event(2, 'x');
      show(l);
      return e;
    },
    {},
  ],
  'ruler span': [
    () => {
      const l = o.ruler({ from: 0, to: 6 });
      const e = l.span(2, 4, 'x');
      show(l);
      return e;
    },
    {},
  ],
  'ruler rider': [
    () => {
      const l = o.ruler({ from: 0, to: 6 });
      const e = o.icon('car');
      show(l);
      l.put(e, 2);
      return e;
    },
    {},
  ],
  'plane vector': [
    (p) => {
      const l = o.plane(3);
      show(l);
      const v = l.vector(2, 1, p);
      add(v);
      return v;
    },
    { show: true, digits: when({ show: true }, { digits: 1 }) },
  ],
  'system thing': [
    (p) => {
      const things = { a: { runs: ['one', 'two'], ...p }, b: { holds: { place: 'x' } } };
      const x = o.system('a to b', things, { ways: { one: 'place' } });
      show(x);
      x.run('one');
      return x.at('a');
    },
    { name: 'other', icon: 'server', runs: ['three', 'four'], holds: { more: 'y' } },
  ],
  'system place': [
    () => {
      const x = o.system('a to b', { a: { runs: ['one'] }, b: { holds: { place: 'x' } } });
      show(x);
      return x.at('place');
    },
    {},
  ],
  'sequence message': [
    (p) => {
      const [a, b] = [box('a'), box('b')];
      show(row(a, b));
      const s = o.sequence([a, b]);
      const m = s.message(a, b, 'hi', p);
      show(s);
      return m;
    },
    { locked: true, lost: true },
  ],
  'sequence note': [
    (p) => {
      const [a, b] = [box('a'), box('b')];
      show(row(a, b));
      const s = o.sequence([a, b]);
      s.message(a, b, 'hi');
      const m = s.note(a, 'hm', p);
      show(s);
      return m;
    },
    {},
  ],
  ...Object.fromEntries(
    Object.entries({
      circle: (g, p) => g.circle(2, p),
      square: (g, p) => g.square(3, p),
      rect: (g, p) => g.rect(3, 2, p),
      polygon: (g, p) =>
        g.polygon(
          [
            [0, 0],
            [4, 0],
            [0, 3],
          ],
          p,
        ),
      segment: (g, p) => g.segment([0, 0], [3, 1], p),
      sector: (g, p) => g.sector(2, 0, 90, p),
      tiles: (g, p) => g.tiles([1, 2, 3], p),
      write: (g, p) => g.write('x = 1', [1, 1], p),
    }).map(([n, f]) => [
      `shapes.${n}`,
      [
        figure(f),
        {
          at: [9, 2],
          corner: [5, 5],
          fill: 1,
          name: untried('it is for what onword says of the shape'),
        },
      ],
    ]),
  ),
  'shape side': [
    () => {
      const g = o.shapes();
      const s = g.square(3);
      s.label('left', 'r');
      show(g, s);
      return s.at('left');
    },
    {},
  ],
  'custom place': [
    () => {
      const c = o.custom({
        w: 300,
        h: 200,
        name: 'pic',
        places: { p: [10, 10, 50, 50] },
        draw(pen) {
          pen.rect(10, 10, 50, 50, { fill: 'blue' });
        },
      });
      show(c);
      return c.at('p');
    },
    {},
  ],
};
