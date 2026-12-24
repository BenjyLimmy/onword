// Messages and walks through a graph, a node that opens, and what points at a node.
import { test } from 'node:test';
import { add, box, brace, col, focus, graph, link, list, say, show, text, tree } from 'onword';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import {
  BALANCER,
  expectApart,
  expectSamePlaces,
  graphWayAt,
  linesOf,
} from '../../support/graphs.js';
import { lastPlaceOf } from '../../support/links.js';
import { bottom, journeyOf, placeAt, propAt, right, sameBackwards } from '../../support/probe.js';
import { toldBy } from '../../support/told.js';

test('graph: a message goes through the nodes, and is lost where the line is cut', () => {
  const way = ['browser', 'balancer', 'b', 'db'];
  let net;
  let arrives;
  let lost;
  const film = build(() => {
    net = graph(BALANCER);
    show(net);
    say`one ${() => {
      arrives = net.send('GET', way);
    }}two three four five six seven eight nine ten`;
    say`one ${() => {
      net.at('balancer', 'b').cut();
      lost = net.send('GET', way);
    }}two three four five six seven eight nine ten`;
  });

  const end = lastPlaceOf(film, arrives);
  const receiver = placeAt(film, net.at('db'), 1);
  ok(
    end.x > receiver.x - 20 && right(end) <= right(receiver) + 20,
    `it ends at ${end.x}, not inside its receiver at ${receiver.x}`,
  );
  ok(
    right(lastPlaceOf(film, lost)) < placeAt(film, net.at('b'), 1).x + 4,
    'the lost one gets further than the cut',
  );
  same(problemsOf(film), []);
});

test('graph: a message is refused by the last node, or lost before it, also on one line', () => {
  const way = ['browser', 'balancer', 'b', 'db'];
  const sent = {};
  let net;
  const film = build(() => {
    net = graph(BALANCER);
    show(net);
    say`one ${() => {
      sent.refused = net.send('GET', way, { refused: true });
    }}two three four five six seven eight nine ten`;
    say`one ${() => {
      sent.lost = net.send('GET', way, { lost: true });
    }}two three four five six seven eight nine ten`;
    say`one ${() => {
      sent.onLine = net.at('b', 'db').send('GET', { refused: true });
    }}two three four five six seven eight nine ten`;
  });

  const receiver = placeAt(film, net.at('db'), 1);
  const placesOf = (message) => {
    const lands = journeyOf(message)[1];
    return [lands, lands + 0.4, lands + 0.8].map((t) => placeAt(film, message, t));
  };
  for (const [name, message] of Object.entries(sent)) {
    const [end, falling, gone] = placesOf(message);
    if (name === 'lost') ok(right(end) < receiver.x - 20, 'it comes as far as its receiver');
    else near(right(end), receiver.x, 10, `${name}: it ends at the side of its receiver`);
    ok(falling.y > end.y + 15, `${name}: it does not fall`);
    ok(gone.here < 0.02, `${name}: it is still there`);
  }
  same(problemsOf(film), []);
  sameBackwards(film);
});

test('graph: several ways at once, a way nobody spelled out, and none', () => {
  let two;
  let long;
  const film = build(() => {
    const net = graph({ ...BALANCER, alone: [] });
    show(net);
    say`one ${() => {
      two = net.send('x', [
        ['balancer', 'a', 'db'],
        ['balancer', 'c', 'db'],
      ]);
    }}two three four five six`;
    say`one ${() => {
      long = net.send('y', ['browser', 'db']);
    }}two three four five six seven eight`;
    say`one ${() => net.send('z', ['browser', 'alone'])}two three`;
  });

  const [one, other] = two.map((message) => placeAt(film, message, 1.4).x);
  near(one, other, 2, 'side by side');
  same(long.stops.length - 1, 3, 'lines on its way:');
  same(toldBy(film), ['there is no way from node "browser" to node "alone"']);
});

test('graph: a walk leaves its trail, the next one starts clean', () => {
  let net;
  const film = build(() => {
    net = graph(BALANCER);
    show(net);
    say`one ${() => net.walk(['browser', 'balancer', 'a'])}two three four five six`;
    say`one ${() => net.walk(['browser', 'balancer', 'c'])}two three four five six`;
  });

  const way = [net.at('browser', 'balancer'), net.at('balancer', 'a'), net.at('balancer', 'c')];
  const walkedAt = (t) => way.map((line) => propAt(film, line, 'walked', t));
  same(walkedAt(film.cues[1].t - 0.05), [1, 1, 0]);
  same(walkedAt(film.duration).slice(1), [0, 1]);
  const visited = [net.at('a'), net.at('c')].map((node) =>
    propAt(film, node, 'visited', film.duration),
  );
  same(visited, [0, 1]);
});

test('graph: a node opens into its inside and closes again, exactly as before', () => {
  let net;
  let inside;
  const film = build(() => {
    net = graph({ a: 'b', b: 'c' });
    show(net);
    say`one two ${() => {
      inside = net.open('b', graph({ x: 'y' }));
    }}three four five six`;
    say`one ${() => net.close('b')}two three four five`;
  });

  const whileOpen = film.cues[1].t - 0.05;
  const nodes = ['a', 'b', 'c'].map((key) => net.at(key));
  const outer = placeAt(film, net.at('b'), whileOpen);
  const inner = placeAt(film, inside.at('x'), whileOpen);
  ok(
    inner.here > 0.99 && inner.x > outer.x && inner.y > outer.y && right(inner) < right(outer),
    'it is not inside its frame',
  );
  expectApart(film, nodes, whileOpen);
  expectSamePlaces(film, nodes, 0.2, film.duration, 'closed again');
  near(placeAt(film, inside.at('x'), film.duration).here, 0);
  same(problemsOf(film), []);
  sameBackwards(film);
});

test('graph: focus, hold, a link and a brace to what is inside', () => {
  let net;
  let words;
  const film = build(() => {
    net = graph(BALANCER);
    const log = box('log');
    show(col(net, log), link(net.at('db'), log));
    words = text('leader');
    say`one ${() => {
      focus(net.at('balancer'), net.at('a'));
      net.at('a').hold(words);
    }}two three ${() => add(brace(net.at('c'), 'last'))}four five six`;
  });

  const held = placeAt(film, words, film.duration);
  ok(held.y > placeAt(film, net.at('a'), film.duration).y, 'it is not held below its owner');
  near(held.here, 1);
  same(problemsOf(film), []);
});

test('graph: a line from a piece of a node starts at that piece, also after the piece moved', () => {
  let root;
  let pages;
  const film = build(() => {
    root = list(['x', 'y', 'z']);
    pages = tree(root, [], { direction: 'right' });
    pages.add(list(['one']), { from: root.at('z') });
    show(pages);
    say`one two ${() => root.insert(1, 'w')}three four five six`;
  });

  const [line] = linesOf(pages);
  for (const t of [0.2, film.duration]) {
    const piece = placeAt(film, root.at('z'), t);
    const [[, y]] = graphWayAt(film, pages, line, t);
    ok(y > piece.y && y < bottom(piece), `it starts beside its piece at ${t}`);
  }
  same(problemsOf(film), []);
});
