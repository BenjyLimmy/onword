// tree: the order of children and how deep they stand.
import { test } from 'node:test';
import { graph, list, say, show, tree } from 'onword';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { expectApart, keysOf, linesOf } from '../../support/graphs.js';
import { middleX, placeAt, sameBackwards } from '../../support/probe.js';

const page = (...keys) => list(keys, { across: true });

test('tree: children keep their order, a page splits beside itself', () => {
  let root;
  let pages;
  let rest;
  const film = build(() => {
    pages = [page('a', 'b'), page('c', 'd', 'e', 'f'), page('x', 'y')];
    root = tree(page('c', 'x'), pages);
    show(root);
    say`one two three ${() => {
      rest = root.split(pages[1], 2);
    }}four five six seven eight`;
  });

  const inOrder = [pages[0], pages[1], rest, pages[2]];
  const lefts = inOrder.map((node) => placeAt(film, node, film.duration).x);
  ok(
    lefts.slice(1).every((x, i) => lefts[i] < x),
    'the new page does not stand right of the old one',
  );
  expectApart(film, inOrder, film.duration);
  same(
    rest.kids.map((item) => item.text),
    ['e', 'f'],
  );

  const lines = linesOf(root);
  same(lines.length, 4);
  ok(lines.at(-1).ends[1] === rest, 'the new line does not go to the new page');
  same(problemsOf(film), []);

  const [before, after] = [1.1, 1.3].map((t) => placeAt(film, rest.kids[0], t).x);
  ok(Math.abs(before - after) < 60, 'its items jump');
  sameBackwards(film);
});

test('tree: nested trees are one tree', () => {
  let root;
  const film = build(() => {
    root = tree('50', [tree('30', ['20', '40']), tree('70', ['60', '80'])]);
    show(root);
    say`one two three`;
  });
  same(keysOf(root), ['50', '30', '20', '40', '70', '60', '80']);
  same(problemsOf(film), []);

  const topOf = (key) => placeAt(film, root.at(key), 1).y;
  const middleOf = (key) => middleX(placeAt(film, root.at(key), 1));
  near(topOf('30'), topOf('70'));
  near(topOf('20'), topOf('80'));
  near(middleOf('30'), (middleOf('20') + middleOf('40')) / 2, 1);
  near(middleOf('50'), (middleOf('30') + middleOf('70')) / 2, 1);
});

test('tree: a graph is no tree by an option', () => {
  const film = build(() => {
    show(graph({ a: ['b', 'c'] }, { tree: true }));
    say`One two three.`;
  });
  ok(problemsOf(film)[0].includes('graph() has no option "tree"'), problemsOf(film)[0]);
});
