// Where graph puts its nodes, its lines and the names of its rows.
import { test } from 'node:test';
import { box, graph, row, say, show, text } from 'onword';
import { inspect } from '../../../src/draw/index.js';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { BALANCER, expectApart, graphWayAt, linesOf, nodesOf } from '../../support/graphs.js';
import { bottom, middleX, middleY, placeAt, right, textsAt } from '../../support/probe.js';
import { expectAmong } from '../../support/problems.js';
import { toldBy } from '../../support/told.js';

/** A film that shows one graph and changes nothing. */
const filmOf = (...args) => {
  let net;
  const film = build(() => {
    net = graph(...args);
    show(net);
    say`one two three four`;
  });
  return { film, net, places: (...keys) => keys.map((key) => placeAt(film, net.at(key), 1)) };
};

test('graph: layers go in the direction, what is alike lines up', () => {
  const { film, places } = filmOf(BALANCER);
  const [browser, balancer, a, b, c, db] = places('browser', 'balancer', 'a', 'b', 'c', 'db');
  ok(
    right(browser) < balancer.x && right(balancer) < b.x && right(b) < db.x,
    'not from left to right',
  );
  near(middleX(a), middleX(c), 1);
  near(middleY(b), middleY(balancer), 1);
  near(middleY(b), middleY(db), 1);
  near(b.y - a.y, c.y - b.y, 1);
  same(problemsOf(film), []);

  const down = filmOf(BALANCER, { direction: 'down' });
  const [upper, lower, first, last] = down.places('browser', 'balancer', 'a', 'c');
  ok(upper.y < lower.y, 'not from above to below');
  near(middleY(first), middleY(last), 1);
});

test('graph: a ring, a way back round the outside, a node to itself: no line runs through a node', () => {
  const graphs = [
    [{ a: 'b', b: 'c', c: 'a' }, { direction: 'round' }],
    [{ a: 'b', b: ['c', 'd'], c: { a: 'again' }, d: { d: 'retry', b: 'back' } }],
    [{ a: ['b', 'd'], b: 'c', c: 'd' }],
    [{ a: ['b', 'd'], b: 'c', c: ['d', 'a'] }, { direction: 'down' }],
  ];
  const T = 1.4;
  for (const [spec, options] of graphs) {
    const { film, net } = filmOf(spec, options);
    same(problemsOf(film), [], JSON.stringify(spec));

    for (const line of linesOf(net)) {
      const way = graphWayAt(film, net, line, T);
      const others = nodesOf(net).filter((node) => !line.ends.includes(node));
      for (const node of others) {
        const place = placeAt(film, node, T);
        for (const [x, y] of way)
          ok(
            x < place.x || x > right(place) || y < place.y || y > bottom(place),
            `${line.ends.map((end) => end.text).join('>')} runs through ${node.title}`,
          );
      }
    }
  }
});

test('graph: fifteen nodes in four layers hold at a readable size, right and down', () => {
  const twoUnder = (i) => [`n${i}`, [`n${2 * i + 1}`, `n${2 * i + 2}`]];
  const spec = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(twoUnder));
  for (const direction of ['right', 'down']) {
    const { film, net, places } = filmOf(spec, { direction });
    same(problemsOf(film), []);
    expectApart(film, nodesOf(net), 1);
    const [{ k }] = places('n0');
    ok(k >= 0.9, `scale ${k}`);
  }
});

test('graph: shown again it is as it was left, and in a smaller place it still fits', () => {
  let net;
  const film = build(() => {
    net = graph(BALANCER);
    show(net);
    say`one ${() => net.remove('c')}two three four`;
    say`one ${() => show(text('pause'))}two three four`;
    say`one ${() => show(row(box('here'), net))}two three four five`;
  });

  const nodes = ['browser', 'balancer', 'a', 'b', 'db'].map((key) => net.at(key));
  expectApart(film, nodes, film.duration);
  for (const node of nodes) {
    const place = placeAt(film, node, film.duration);
    near(place.here, 1);
    ok(place.x > 20 && right(place) < 1900, `${node.title} leaves the frame`);
  }
  same(problemsOf(film), []);
});

test('graph: arrows may point back, to the parent', () => {
  /** How far the tip of the arrow from a to b is from one of the two, on the way between them. */
  const tipFrom = (key, { film, net, places }) => {
    const { op } = film.drawn(1).find((item) => item.node === net.at('a', 'b'));
    const height = (shape) => shape.y1 - shape.y0;
    const [head] = inspect([op]).sort((one, other) => height(other) - height(one));
    const [place] = places(key);
    return key === 'a' ? head.x0 - right(place) : place.x - head.x1;
  };
  const back = filmOf({ a: 'b' }, { arrows: 'back' });
  same(problemsOf(back.film), []);
  const fromParent = tipFrom('a', back);
  ok(fromParent > 0 && fromParent < 40, `its tip is ${fromParent} px from the parent`);
  const fromChild = tipFrom('b', filmOf({ a: 'b' }));
  near(fromParent, fromChild, 4, 'as far as the other one from the child');

  expectAmong(toldBy(filmOf({ a: 'b' }, { arrows: 'up' }).film), /arrows is 'up'/);
});

test('graph: arrows: false draws lines without a head', () => {
  const amountDrawn = (arrows) => {
    const { film } = filmOf({ a: ['b'] }, { arrows });
    same(film.problems, []);
    return JSON.stringify(film.frame(1)).length;
  };
  ok(amountDrawn(false) < amountDrawn(undefined), 'there is still a head');
});

test('graph: rows have names, before all nodes, at the height of their row; a name may go to another row', () => {
  let net;
  const film = build(() => {
    net = graph({ a: 'b', b: ['c', 'x'] }, { align: 'start', rows: { main: 'c', mine: 'x' } });
    show(net);
    say`one ${() => {
      net.add('d', { from: 'c' });
      net.row('mine', 'd');
      net.row('left', 'x');
    }}two three four.`;
  });
  same(problemsOf(film), []);

  const nameAt = (t, name) => textsAt(film, t).find((item) => item.text === name);
  const heightAt = (t, name) => (nameAt(t, name).y0 + nameAt(t, name).y1) / 2;
  const atFirst = 0.3;
  for (const [name, key] of [
    ['main', 'c'],
    ['mine', 'x'],
  ]) {
    near(heightAt(atFirst, name), middleY(placeAt(film, net.at(key), atFirst)), 8, name);
    ok(
      nameAt(atFirst, name).x1 < placeAt(film, net.at('a'), atFirst).x - 10,
      `${name} does not stand before all nodes`,
    );
  }
  ok(
    Math.abs(heightAt(film.duration, 'mine') - heightAt(film.duration, 'main')) > 40,
    'two names of one row do not stand under each other',
  );

  const unknown = filmOf({ a: 'b' }, { rows: { main: 'z' } });
  expectAmong(toldBy(unknown.film), /never comes into the graph/);
});
