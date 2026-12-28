// Every part an author can make, and every piece of one at which something could be held.
import {
  add,
  axes,
  bars,
  board,
  box,
  brace,
  cells,
  code,
  col,
  custom,
  formula,
  graph,
  grid,
  histogram,
  icon,
  lanes,
  link,
  list,
  number,
  over,
  plane,
  row,
  ruler,
  sequence,
  shapes,
  system,
  table,
  terminal,
  text,
  timeline,
  tree,
} from 'onword';

const pair = () => row(box('x'), box('y'));
const letters = () => list(['a', 'b', 'c']);
const plot = () => axes({ x: [0, 4], y: [0, 4] });
const table3 = () =>
  table(
    ['nr', 'name'],
    [
      [1, 'mia'],
      [2, 'cho'],
      [3, 'lea'],
    ],
  );
const twoThings = () =>
  system('a to b', { a: { runs: ['x', 'y'] }, b: { holds: { c: 'd' } } }, { ways: { x: 'c' } });
/** It is the whole picture: no part holds it, and what stands on it is written on it. */
const twoPlates = () =>
  board({ a: { at: [1, 1], runs: ['x'] }, b: { at: [2, 1], holds: ['c'] }, 'a -> b': {} });
const twoRows = () =>
  timeline(
    {
      a: { bars: [0, 6, 'x'], end: { lost: 'all' } },
      b: [2, 9],
      c: { line: 4, until: 5 },
      d: { words: 'Which?' },
    },
    { to: 10 },
  );
const talk = () => sequence([box('p'), box('q')]);
const line = () => ruler({ from: 0, to: 10 });
const twoLanes = (first = 'init') =>
  lanes(
    [
      [first, [0, 14, 'runs']],
      ['web', [14, 32, 'runs']],
    ],
    { to: 40 },
  );

/** A sheet of squares with something on it. */
function sheet() {
  const g = shapes();
  g.at(0, 0).put(text('here'));
  return g;
}

/** What needs no more room than a few boxes: it can stand at one point of a plot. */
export const SMALL_PARTS = {
  box: () => box('web'),
  'box with an icon': () => box('web', { icon: 'server', sub: 'port 80' }),
  icon: () => icon('cube'),
  number: () => number(42),
  text: () => text('hello there'),
  cells: () => cells(3),
  custom: () => custom({ w: 300, h: 200, draw: (pen) => pen.rect(0, 0, 300, 200) }),
  formula: () => formula('a+b'),
  list: () => list(['one', 'two', 'three']),
  'list across': () => list(['one', 'two', 'three'], { across: true }),
  col: () => col(box('x'), box('y')),
  row: pair,
  frame: () => row(box('x'), box('y'), { label: 'frame' }),
  grid: () => grid(2, box('x'), box('y'), box('z')),
};

export const PARTS = {
  ...SMALL_PARTS,
  code: () => code('let a = 1;\nlet b = 2;'),
  graph: () => graph({ a: 'b' }),
  tree: () => tree('a', ['b', 'c']),
  bars: () => bars({ a: 3, b: 5 }),
  histogram: () => histogram({ from: 0, to: 10 }),
  over: () => over(cells(9), text('nine')),
  lanes: () => twoLanes(),
  plane: () => plane(4),
  ruler: line,
  sequence: talk,
  shapes: sheet,
  system: twoThings,
  table: table3,
  terminal: () => terminal('laptop'),
  axes: plot,
};

/** Puts a small box into a part and returns the box. */
function boxAt(place) {
  const small = box('x', { size: 's' });
  place.put(small);
  return small;
}

/** Pieces with room at their side: [the whole, its piece]. */
export const PIECES_THAT_HOLD = {
  'node of a graph': [() => graph({ a: 'b' }), (whole) => whole.at('a')],
  'leaf of a tree': [() => tree('a', ['b', 'c']), (whole) => whole.at('b')],
  'row of lanes': [() => twoLanes(), (whole) => whole.at('init')],
  'head of lanes': [() => twoLanes(box('x')), (whole) => whole.at('x').kids[0]],
  'head of a sequence': [talk, (whole) => whole.actors[0]],
  'box in a row': [pair, (whole) => whole.kids[0]],
  'box in a list': [() => list([box('x'), 'b', 'c']), (whole) => whole.at(1)],
  'box on a ruler': [line, (whole) => boxAt({ put: (small) => whole.put(small, 4) })],
  'place in axes': [plot, (whole) => whole.at(2, 2)],
  'box in axes': [plot, (whole) => boxAt(whole.at(2, 2))],
  'dot in axes': [plot, (whole) => add(whole.dot(2, 2))],
  'place in a plane': [() => plane(4), (whole) => whole.at(1, 1)],
  'vector in a plane': [() => plane(4), (whole) => add(whole.vector(1, 2))],
  'place on a sheet': [sheet, (whole) => whole.at(0, 1)],
  'box on a sheet': [sheet, (whole) => boxAt(whole.at(0, 2))],
};

const linkIn = (whole) => add(link(...whole.kids));

/** Pieces without: they stand among their neighbours, or on their way. */
export const PIECES_THAT_HOLD_NOTHING = {
  cell: [() => cells(4), (whole) => whole.at(2)],
  'pair of cells': [() => cells(4), (whole) => whole.at([2, 3])],
  bar: [() => bars({ a: 3, b: 5 }), (whole) => whole.at('a')],
  bin: [() => histogram({ from: 0, to: 10 }), (whole) => whole.at(3)],
  item: [letters, (whole) => whole.at(2)],
  'row of a table': [table3, (whole) => whole.at(2)],
  'cell of a table': [table3, (whole) => whole.at(2, 'name')],
  'line of a graph': [() => graph({ a: 'b' }), (whole) => whole.at('a', 'b')],
  'bar of lanes': [() => twoLanes(), (whole) => whole.at('init').at(1)],
  shape: [shapes, (whole) => add(whole.circle(2))],
  'side of a shape': [shapes, (whole) => add(whole.square(2)).at('left')],
  'event on a ruler': [line, (whole) => whole.event(3, 'q')],
  'span on a ruler': [line, (whole) => whole.span(3, 6, 'q')],
  curve: [plot, (whole) => add(whole.curve((x) => x))],
  'line of a terminal': [() => terminal('laptop'), (whole) => whole.run('ls', 'a b')],
  'line of code': [() => code('let a = 1;\nlet b = 2;'), (whole) => whole.at(1)],
  'term of a formula': [() => formula('a+b'), (whole) => whole.at('a')],
  'word of a text': [() => text('hello there'), (whole) => whole.at('hello')],
  'message of a sequence': [talk, (whole) => whole.message(...whole.actors, 'GET /')],
  'thing in a system': [twoThings, (whole) => whole.at('a')],
  'place in a system': [twoThings, (whole) => whole.at('c')],
  'plate on a board': [twoPlates, (whole) => whole.at('a')],
  'row on a board': [twoPlates, (whole) => whole.at('c')],
  'way on a board': [twoPlates, (whole) => whole.at('a -> b')],
  'row of a timeline': [twoRows, (whole) => whole.at('a')],
  'bar of a timeline': [twoRows, (whole) => whole.at(['a', 1])],
  'end of a row': [twoRows, (whole) => whole.at(['a', 'lost'])],
  'line of a timeline': [twoRows, (whole) => whole.at('c')],
  'time that a line leaves': [twoRows, (whole) => whole.at('c').room],
  'title of the ends': [twoRows, (whole) => whole.at('lost')],
  'words of a timeline': [twoRows, (whole) => whole.at('d')],
  'axis of a timeline': [twoRows, (whole) => whole.kids.find((kid) => kid.isAxis)],
  'note of a sequence': [talk, (whole) => whole.note(whole.actors[0], 'remark')],
  link: [pair, linkIn],
  'message on a link': [pair, (whole) => linkIn(whole).send('m', { stay: true })],
  brace: [letters, (whole) => add(brace(whole.at([1, 2]), 'two'))],
};
