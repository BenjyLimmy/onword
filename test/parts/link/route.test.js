// The way a link takes: straight, round something, beside another, into a frame.
import { test } from 'node:test';
import { box, cells, col, graph, grid, link, list, remove, row, say, show, text } from 'onword';
import { crossings } from '../../../src/parts/link/cost.js';
import { lengthOf, pointAt } from '../../../src/parts/shared/way-geometry.js';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { lineAt, wayAt } from '../../support/links.js';
import { pairsOf } from '../../support/pairs.js';
import { overlap } from '../../support/places.js';
import {
  bottom,
  journeyOf,
  momentsBetween,
  placeAt,
  right,
  sameBackwards,
  sentOn,
  textsAt,
} from '../../support/probe.js';

const OUTWARDS = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] };
const STEP_PX = 2;

/** Whether a way runs through a place, more than so many px inside its rim. */
const runsThrough = (way, place, rimPx = 0) => {
  const steps = Math.ceil(lengthOf(way) / STEP_PX);
  return Array.from({ length: steps }, (_, i) => pointAt(way, i * STEP_PX)).some(
    ([x, y]) =>
      x > place.x + rimPx &&
      x < right(place) - rimPx &&
      y > place.y + rimPx &&
      y < bottom(place) - rimPx,
  );
};

/** Layouts in which many lines meet in one box, with the two ends of each line. */
const HUBS = {
  'five from one side': () => {
    const server = box('API server');
    const nodes = [1, 2, 3, 4, 5].map((i) => box(`node ${i}`));
    return { layout: row(server, col(...nodes)), ends: nodes.map((node) => [server, node]) };
  },
  'two hubs and a line past the second': () => {
    const deployment = box('Deployment');
    const setA = box('set a');
    const setB = box('set b');
    const pods = [1, 2, 3].map((i) => box(`pod ${i}`));
    return {
      layout: row(deployment, col(setA, setB), col(...pods)),
      ends: [
        [deployment, setA],
        [deployment, setB],
        [setA, pods[0]],
        [setB, pods[2]],
        [deployment, pods[2]],
      ],
    };
  },
  'out of a corner': () => {
    const hub = box('hub');
    const nodes = [1, 2, 3, 4, 5].map((i) => box(`n${i}`));
    return { layout: grid(3, hub, ...nodes), ends: nodes.map((node) => [hub, node]) };
  },
};

const allOrders = (items) => {
  if (items.length < 2) return [items];
  return items.flatMap((item, i) =>
    allOrders(items.toSpliced(i, 1)).map((others) => [item, ...others]),
  );
};

/** A line from one cell of a heap in a frame down to a box, with a message on it. */
const linkFromCell = (options) => {
  let cell;
  let line;
  const film = build(() => {
    const heap = cells(4, { as: 'good' });
    const store = box('store');
    cell = heap.at(2);
    line = link(cell, store, options);
    show(col(row(heap, { label: 'pod' }), store), line);
    say`One ${() => line.send('GET')}two three four five six seven.`;
  });
  return { film, cell, line };
};

test('link: from and to choose the sides at which it leaves and arrives; one that does not exist is told', () => {
  /** 1 where a point of a way goes in this direction, -1 where it goes against it. */
  const along = ([, , dx, dy], [x, y]) => dx * x + dy * y;
  for (const side of Object.keys(OUTWARDS)) {
    const from = linkFromCell({ from: side });
    const leaving = pointAt(wayAt(from.film, from.line, 0.2), 1);
    ok(along(leaving, OUTWARDS[side]) > 0.9, `${side}: it leaves towards ${leaving.slice(2)}`);

    const to = linkFromCell({ to: side });
    const way = wayAt(to.film, to.line, 0.2);
    const arriving = pointAt(way, lengthOf(way) - 1);
    ok(along(arriving, OUTWARDS[side]) < -0.9, `${side}: it comes in towards ${arriving.slice(2)}`);
  }

  const wrong = build(() => {
    const a = box('a');
    const b = box('b');
    show(row(a, b), link(a, b, { from: 'above' }));
    say`One two.`;
  });
  ok(
    wrong.problems.some((problem) => /has no side/.test(problem.what)),
    'nobody says that there is no side "above"',
  );
});

test('link: what is sent from a small piece starts beside it when from names a side', () => {
  const sharedPx = ({ film, cell, line }) => {
    const [start] = journeyOf(sentOn(line));
    const { across, down } = overlap(
      placeAt(film, sentOn(line), start + 0.02),
      placeAt(film, cell, start + 0.02),
    );
    return Math.max(0, across) * Math.max(0, down);
  };
  ok(sharedPx(linkFromCell({})) > 1000, 'without a word it lies on the piece');
  near(sharedPx(linkFromCell({ from: 'bottom' })), 0, 60);
});

test('link: straight where nothing is between, round what comes between, back when it goes', () => {
  let middle;
  let line;
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    middle = box('m');
    const cards = row(a, b);
    line = link(a, b);
    show(cards, line);
    say`one ${() => {
      cards.setKids([a, middle, b]);
    }}two three four five six seven ${() => remove(middle)}eight nine ten eleven twelve thirteen`;
  });

  same(wayAt(film, line, 0.1).length, 2, 'straight:');
  const whileBetween = film.cues[1].t - 0.1;
  const bent = wayAt(film, line, whileBetween);
  ok(bent.length > 2, 'it does not bend');
  ok(!runsThrough(bent, placeAt(film, middle, whileBetween)), 'it is not clear of m');
  same(wayAt(film, line, film.duration).length, 2, 'straight again:');

  for (const t of momentsBetween(0.1, film.duration, 0.05)) {
    const place = placeAt(film, middle, t);
    if (place.here > 0.5)
      ok(!runsThrough(wayAt(film, line, t), place, 6), `runs through m at ${t.toFixed(2)}`);
  }
  same(problemsOf(film), []);
  sameBackwards(film);
});

test('link: two and three between the same pair run side by side', () => {
  let lines;
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    lines = [link(a, b, { label: 'asks' }), link(b, a, { label: 'answers' }), link(a, b)];
    show(row(a, b), ...lines);
    say`one two three`;
  });

  const heights = lines.map((line) => {
    const way = wayAt(film, line, 1);
    return (way[0][1] + way.at(-1)[1]) / 2;
  });
  const [upper, middle, lower] = heights.sort((one, other) => one - other);
  ok(middle - upper > 30 && lower - middle > 30, `lanes at ${heights}`);
  same(problemsOf(film), []);
});

test('link: three that meet at one box end in three places, never in one point', () => {
  let lines;
  const film = build(() => {
    const senders = ['a', 'b', 'c'].map((name) => box(name, { size: 's' }));
    const server = box('server');
    lines = senders.map((sender) => link(sender, server));
    show(row(col(...senders), server), ...lines);
    say`one two three`;
  });

  const heights = lines.map((line) => lineAt(film, line, 1).ways[0].at(-1)[1]);
  const [upper, middle, lower] = heights;
  for (const other of [upper, lower]) ok(Math.abs(other - middle) > 14, `heads at ${heights}`);
});

test('link: one that only comes for a message leaves and arrives level, also between things that are not quite level', () => {
  let line;
  const film = build(() => {
    const shop = box('shop');
    const bank = box('bank');
    const heap = cells(9);
    line = link(shop, bank);
    show(col(row(shop, col(bank, text('open'), text('till six'))), heap));
    say`One ${() => {
      line.send('hello');
      heap.fill(9);
    }}two three four.`;
  });

  const isLevel = ([x0, y0], [x1, y1], slope) =>
    Math.abs(y1 - y0) < slope * Math.abs(x1 - x0) + 0.5;
  const moments = momentsBetween(...journeyOf(sentOn(line)));
  ok(moments.length > 10, `it is there for ${moments.length} frames`);
  for (const t of moments) {
    const [way] = lineAt(film, line, t).ways;
    ok(
      isLevel(...way.slice(0, 2), 0.12) && isLevel(...way.slice(-2), 0.02),
      `it is slanted at ${t.toFixed(2)}: ${JSON.stringify(way)}`,
    );
  }
});

test('link: one to itself is a loop', () => {
  let line;
  const film = build(() => {
    const a = box('a');
    line = link(a, a, { label: 'again' });
    show(row(a, box('b')), line);
    say`one two three`;
  });
  ok(wayAt(film, line, 1).length > 4, 'it is not a loop');
  same(problemsOf(film), []);
});

test('link: one from a piece inside a part starts at the rim of that part, at the height of the piece', () => {
  let items;
  let line;
  const film = build(() => {
    items = list(['one', 'two', 'three']);
    const server = box('server');
    line = link(items.at('two'), server);
    show(row(items, server), line);
    say`one two three`;
  });

  const [[x, y]] = wayAt(film, line, 1);
  const piece = placeAt(film, items.at('two'), 1);
  ok(x >= right(placeAt(film, items, 1)) - 2, 'it does not start at the rim of the whole');
  ok(y > piece.y && y < bottom(piece), 'it does not start at the height of the piece');
  same(problemsOf(film), []);
});

test('link: it goes to a node in a graph', () => {
  let line;
  const film = build(() => {
    const net = graph({ a: 'b' });
    const other = box('o');
    line = link(net.at('b'), other, { dashed: true });
    show(row(net, other), line);
    say`one two`;
  });
  same(problemsOf(film), []);
  near(placeAt(film, line, 0.5).here, 1);
});

test('link: an end that is not a part is told', () => {
  const film = build(() => {
    const a = box('a');
    show(a);
    link(a, 'b');
    say`one two`;
  });
  same(
    film.problems.map((problem) => problem.what),
    ["link() joins parts, and got 'b'"],
  );
});

test('link: lines round one thing do not cross, and it does not matter which was made first', () => {
  const someOrders = allOrders([0, 1, 2, 3, 4]).filter((_, i) => i % 7 === 0);
  for (const [name, makeHub] of Object.entries(HUBS)) {
    const results = new Set();
    for (const order of someOrders) {
      const lines = [];
      const film = build(() => {
        const { layout, ends } = makeHub();
        for (const i of order) lines[i] = link(...ends[i]);
        show(layout, ...order.map((i) => lines[i]));
        say`one two three four five six seven`;
      });
      same(problemsOf(film), [], name);

      const ways = lines.map((line) => wayAt(film, line, 1.5));
      for (const [one, other] of pairsOf(ways))
        same(crossings(one, other), 0, `${name}, crossings:`);
      const rounded = ways.map((way) => way.map((point) => point.map(Math.round)));
      results.add(JSON.stringify(rounded));
    }
    same(results.size, 1, `${name}, results:`);
  }
});

test('link: a line into a titled frame goes past its title', () => {
  let toMiddle;
  const film = build(() => {
    const deployment = box('Deployment');
    const pods = [1, 2, 3].map((i) => box(`pod ${i}`));
    const nodes = pods.map((pod, i) => col(pod, { label: `node ${i + 1}` }));
    const lines = pods.map((pod) => link(deployment, pod));
    toMiddle = lines[1]; // straight down it would run through the title
    show(col(deployment, row(...nodes)), lines);
    say`one two three four five six seven`;
  });
  same(problemsOf(film), []);

  const title = textsAt(film, 1.5).find((item) => item.text === 'node 2');
  for (const [x, y] of wayAt(film, toMiddle, 1.5))
    ok(
      y < title.y0 || y > title.y1 + 20 || x > title.x1 + 4,
      `the line is at ${Math.round(x)}, the title ends at ${Math.round(title.x1)}`,
    );
});

test('link: a line goes round the frame of others, not through it', () => {
  let frame;
  let line;
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    frame = col(box('loop'), { label: 'controller' });
    line = link(a, b);
    show(row(a, frame, b), line);
    say`one two three four five six seven`;
  });

  const place = placeAt(film, frame, 1.5);
  const heights = wayAt(film, line, 1.5).map(([, y]) => y);
  const [top, low] = [Math.min(...heights), Math.max(...heights)];
  ok(
    top < place.y - 20 || low > bottom(place) + 20,
    `the line at ${top} to ${low} keeps too close to the frame at ${place.y} to ${bottom(place)}`,
  );
});
