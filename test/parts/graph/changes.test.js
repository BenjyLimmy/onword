// What a graph does when a node comes, goes, or moves to another one.
import { test } from 'node:test';
import { box, graph, list, row, say, show, text } from 'onword';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { BALANCER, expectApart, expectSamePlaces, keysOf, linesOf } from '../../support/graphs.js';
import {
  bottom,
  clearWordsAt,
  middleY,
  momentsBetween,
  placeAt,
  propAt,
  right,
  sameBackwards,
} from '../../support/probe.js';
import { expectAmong } from '../../support/problems.js';
import { toldBy } from '../../support/told.js';

const textsOf = (nodes) => nodes.map((node) => node.text);

test('graph: adding a node moves no other, also one far in the future', () => {
  let net;
  let added;
  const film = build(() => {
    net = graph(BALANCER);
    show(net);
    say`one two ${() => {
      added = net.add('d', { from: 'balancer', to: 'db' });
    }}three four five six seven`;
  });

  const others = ['browser', 'balancer', 'a', 'b', 'c', 'db'].map((key) => net.at(key));
  const end = film.duration - 0.1;
  expectSamePlaces(film, others, 0.2, end, 'after the add');
  expectApart(film, [...others, added], end);
  ok(
    placeAt(film, added, 0.5).here === 0 && placeAt(film, added, film.duration).here === 1,
    'it does not come at its word',
  );
  ok(propAt(film, net.at('d', 'db'), 'enter', 0.5) !== 1, 'its line is there before it');
  same(problemsOf(film), []);
  sameBackwards(film);
});

test('graph: a node between two pushes only what follows', () => {
  let net;
  let between;
  const film = build(() => {
    net = graph({ a: 'b', b: 'c' });
    show(net);
    say`one two three four five six seven eight nine ten eleven twelve thirteen fourteen ${() => {
      between = net.add('x', { between: ['a', 'b'] });
    }}three four five six`;
  });

  const ends = linesOf(net).map((line) => textsOf(line.ends).join('>'));
  same(ends.sort(), ['a>x', 'b>c', 'x>b']);
  const [a, b, c] = ['a', 'b', 'c'].map((key) => net.at(key));
  const end = film.duration - 0.1;
  const [left, middle, next] = [a, between, b].map((node) => placeAt(film, node, end).x);
  ok(left < middle && middle < next, 'it does not stand between them');
  expectApart(film, [a, between, b, c], end);
});

test('graph: removing leaves the others where they were', () => {
  const left = ['browser', 'balancer', 'a', 'c', 'db'];
  let net;
  const film = build(() => {
    net = graph(BALANCER);
    show(net);
    say`one two ${() => net.remove('b')}three four five six`;
  });

  const nodes = left.map((key) => net.at(key));
  expectSamePlaces(film, nodes, 0.2, film.duration, 'after the remove');
  same(keysOf(net), left);
  same(linesOf(net).length, 5);
  same(problemsOf(film), []);
});

test('graph: put back and taken out in one cue, it stays out', () => {
  const makers = {
    graph: () => {
      const net = graph({ a: ['b', 'c'], b: 'd', c: 'd' });
      return { whole: net, piece: net.at('b'), key: 'b' };
    },
    row: () => {
      const piece = box('b');
      return { whole: row(box('a'), piece, box('c')), piece, key: piece };
    },
  };
  for (const [name, make] of Object.entries(makers)) {
    let piece;
    const film = build(() => {
      const parts = make();
      const { whole, key } = parts;
      piece = parts.piece;
      show(whole);
      say`one two ${() => whole.remove(key)}three four five six seven`;
      say`one two ${() => {
        whole.reset();
        whole.remove(key);
      }}three four five six`;
    });
    for (const t of [film.cues[1].t + 0.9, film.duration])
      near(placeAt(film, piece, t).here, 0, 0.01, `${name} at ${t}`);
  }
});

test('graph: changed before it is shown, while it arrives, and twice in one cue', () => {
  let net;
  const film = build(() => {
    net = graph({ a: 'b' });
    net.add('c', { from: 'b' });
    net.remove('a');
    net.at('b').as('good');
    say`one ${() => {
      show(net);
      net.add('d', { from: 'c' });
      net.add('e', { from: 'd' }).as('bad');
      net.disconnect('d', 'e');
    }}two three four five six seven`;
  });

  same(keysOf(net), ['b', 'c', 'd', 'e']);
  same(problemsOf(film), []);
  const nodes = keysOf(net).map((key) => net.at(key));
  expectApart(film, nodes, film.duration);
  ok(net.at('d').home.t >= film.cues[0].t, 'it comes before the graph');
  near(placeAt(film, net.at('e'), film.duration).here, 1);
  sameBackwards(film);
});

test('graph: what changes in a node that came later is laid out at its word, not at the next change of the graph', () => {
  const filmWith = ({ late }) => {
    let items;
    let name;
    const film = build(() => {
      const net = graph({ a: 'b' });
      items = list(['fay', 'ivy'], { across: true });
      name = text('main');
      const addBoth = () => {
        net.add(items, { from: 'a' });
        net.add('c', { from: 'b' });
      };
      if (!late) addBoth();
      show(net);
      say`one ${() => late && addBoth()}two three four five six ${() => {
        items.insert(2, 'hal');
        net.at('c').hold(name);
      }}seven eight nine ten eleven twelve`;
    });
    same(problemsOf(film), []);
    const { x } = placeAt(film, items, film.duration);
    return {
      name: placeAt(film, name, film.duration),
      itemsFromLeft: items.kids.map((item) => Math.round(placeAt(film, item, film.duration).x - x)),
    };
  };

  const [fromTheStart, later] = [filmWith({ late: false }), filmWith({ late: true })];
  same(later.itemsFromLeft, fromTheStart.itemsFromLeft, 'the list:');
  near(later.name.here, 1);
  ok(later.name.w > 20, 'its name has no place');
});

test('graph: a rebase carries all that follows along, then up into the line', () => {
  let net;
  const film = build(() => {
    net = graph({ A: 'B', B: ['C', 'D'], D: 'E', C: 'F' }, { align: 'start' });
    show(net);
    say`one two ${() => net.move('D', { from: 'F' })}three four five six seven`;
  });
  const placeOf = (key, t) => placeAt(film, net.at(key), t);
  const start = 0.8;
  const end = film.duration;

  ok(middleY(placeOf('D', start - 0.1)) > middleY(placeOf('A', 0)) + 60, 'no lane of its own');
  near(middleY(placeOf('D', end)), middleY(placeOf('A', end)), 1);
  const [xOfF, xOfD, xOfE] = ['F', 'D', 'E'].map((key) => placeOf(key, end).x);
  ok(xOfF < xOfD && xOfD < xOfE, 'they do not stand after F');
  same(
    film.at(end, () => textsOf(net.at('F', 'D').ends)),
    ['F', 'D'],
  );
  const base = ['A', 'B', 'C', 'F'].map((key) => net.at(key));
  expectSamePlaces(film, base, 0.2, end, 'the base');

  const distanceBefore = placeOf('E', 0.2).x - placeOf('D', 0.2).x;
  for (const t of momentsBetween(start, end, 0.05)) {
    const [moved, standing] = [placeOf('D', t), placeOf('F', t)];
    const isBeside = moved.x > right(standing) || right(moved) < standing.x;
    ok(isBeside || moved.y > bottom(standing) - 1, `D crosses F at ${t}`);
    near(placeOf('E', t).x - moved.x, distanceBefore, 1.5, 'E does not keep its distance');
  }
  same(problemsOf(film), []);
  sameBackwards(film);
});

test('graph: a rebase that leaves the old ones: they stay where they were, pale, and copies hang on the new place', () => {
  let net;
  let old;
  const film = build(() => {
    net = graph({ a: 'b', b: ['c', 'x'], x: 'y' }, { align: 'start' });
    show(net);
    old = net.at('x');
    const moveCopies = () =>
      net.move('x', { from: 'c', leave: true, names: ['p', 'q'], as: 'good' });
    say`one ${moveCopies}two three four five.`;
  });
  same(problemsOf(film), []);

  const [before, after] = [0.2, film.duration].map((t) => placeAt(film, old, t));
  near(before.x, after.x);
  near(before.y, after.y);
  near(after.here, 1);
  near(propAt(film, old, 'out', film.duration), 1);
  same(clearWordsAt(film, film.duration).sort(), ['a', 'b', 'c', 'p', 'q', 'x', 'y']);
  const lines = [net.at('c', 'p'), net.at('p', 'q'), net.at('b', 'x')];
  ok(
    lines.every((line) => !line.isNothing),
    'a line is missing',
  );
  const [copy, parent] = ['p', 'c'].map((key) => placeAt(film, net.at(key), film.duration));
  near(copy.y, parent.y);

  const withoutNames = build(() => {
    const other = graph({ a: ['b', 'x'] });
    show(other);
    say`one ${() => other.move('x', { from: 'b', leave: true })}two three.`;
  });
  expectAmong(clearWordsAt(withoutNames, withoutNames.duration), /^x'$/);
});

test('graph: names that are not there, and nodes that cannot', () => {
  const film = build(() => {
    const net = graph({ a: 'b' }, { nodes: { zz: { icon: 'server' } } });
    show(net);
    say`one ${() => {
      net.at('q');
      net.connect('a', 'b');
      net.add('a', { from: 'b' });
      net.move('a', { from: 'b' });
      net.open('a');
      net.send('x', 'a');
      net.split('a', 1);
    }}two three`;
  });
  same(toldBy(film), [
    'nodes names "zz", which is not in the graph',
    "graph has no piece 'q'",
    'node "a" and node "b" are connected already',
    'the graph has a node "a" already',
    'node "b" follows node "a", so node "a" cannot hang on it',
    'there is nothing inside node "a"',
    'send() needs the way',
    'node "a" cannot be cut at 1',
  ]);
});

test('graph: two parts that say the same both come into it, and each is found by the words it came with', () => {
  let net;
  let first;
  let second;
  const film = build(() => {
    net = graph({ a: 'b' });
    show(net);
    [first, second] = [box('???'), box('???')];
    say`one ${() => net.add(first, { from: 'b' })}two three ${() => first.to('7c5')}four five.`;
    say`one ${() => net.add(second, { from: 'b' })}two three four five.`;
  });
  same(problemsOf(film), []);
  same([net.at('???') === first, net.at('??? 2') === second], [true, true]);
  same(
    ['7c5', '???'].filter((word) => clearWordsAt(film, film.duration).includes(word)),
    ['7c5', '???'],
  );
});

test('graph: what is added with straight: true goes on in the line of what it hangs on, also after another one', () => {
  const heightsWith = (options) => {
    let net;
    const film = build(() => {
      net = graph({ a: 'b' }, { align: 'start' });
      show(net);
      say`one ${() => net.add('mine', { from: 'b' })}two three four five.`;
      say`one ${() => net.add('main', { from: 'b', ...options })}two three four five.`;
    });
    same(problemsOf(film), []);
    return ['b', 'mine', 'main'].map((key) => middleY(placeAt(film, net.at(key), film.duration)));
  };
  const [line, mine, main] = heightsWith({ straight: true });
  near(main, line, 1);
  ok(mine > line + 40, 'the branch has no lane of its own');
  const [before, first] = heightsWith({});
  near(first, before, 1);
});
