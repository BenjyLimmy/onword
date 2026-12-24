// The words and the ring of a link keep their side and stay clear of others.
import { test } from 'node:test';
import { box, cells, col, graph, link, row, say, show } from 'onword';
import { bestSpot, steadySpots, wordsAt } from '../../../src/parts/shared/way-words.js';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { lineAt, wayAt } from '../../support/links.js';
import { bottom, middleX, momentsBetween, placeAt, right, textsAt } from '../../support/probe.js';

/** Four spots beside a line: early or late on its way, on the left (1) or on the right (-1). */
const SPOTS = [
  { f: 'early', side: 1 },
  { f: 'early', side: -1 },
  { f: 'late', side: 1 },
  { f: 'late', side: -1 },
];

/** Where words stand moment after moment, when the four spots cost this much at each. */
const spotsChosen = (...costsOfMoments) => {
  const groups = costsOfMoments.map((costs) => [
    { spots: SPOTS.map((spot, i) => ({ ...spot, cost: costs[i] })) },
  ]);
  return steadySpots(groups).map(({ f, side }) => `${f} ${side === 1 ? 'left' : 'right'}`);
};

test('link: marked, the line itself is darker and heavier, in a graph too, until the line is said', () => {
  let line;
  let edge;
  const film = build(() => {
    const a = box('a');
    const net = graph({ x: { y: 'words' } });
    line = link(a, net.at('x'));
    edge = net.at('x', 'y');
    show(row(a, net), line);
    say`one two ${() => line.mark()}three four five`;
    say`one two ${() => edge.mark()}three four five`;
  });

  const marksAt = (t) =>
    [line, edge].map((each) => Math.round(100 * lineAt(film, each, t).marked) / 100);
  const [first, second] = film.cues;
  same(marksAt(0.5), [0, 0]);
  same(marksAt(first.t + 0.6), [1, 0]);
  same(marksAt(second.t + 0.6), [0, 1]);
  same(problemsOf(film), []);
});

test('link: its words keep their place while another line comes and goes', () => {
  const film = build(() => {
    const api = box('api', { size: 's' });
    const jobs = box('jobs', { size: 's' });
    const files = box('files', { size: 's' });
    const heap = cells(6, { columns: 3 });
    const reads = link(api, files, { label: 'reads' });
    show(row(col(api, jobs), files, heap), reads, link(api, jobs));
    say`one ${() => link(jobs, files, heap.at(3)).send('job')}two three four five six. And`;
    say`seven eight nine ten.`;
  });
  same(problemsOf(film), []);
  ok(film.overlays.length === 3, 'the other line does not come');

  const wordsNow = (t) => textsAt(film, t).find((item) => item.text === 'reads');
  const before = wordsNow(0.1);
  for (const t of momentsBetween(0.1, film.duration, 0.1)) {
    near(wordsNow(t).x0, before.x0, 0.01, `at ${t.toFixed(1)}`);
    near(wordsNow(t).y0, before.y0, 0.01, `at ${t.toFixed(1)}`);
  }
});

test('link: the words of a line keep their side while things come and go', () => {
  same(
    spotsChosen([0, 9, 10, 19], [12, 0, 22, 9], [0, 9, 10, 19]),
    ['early left', 'early left', 'early left'],
    'a little better is no reason to go to the other side',
  );
  same(
    spotsChosen([0, 9, 10, 19], [900, 0, 900, 9]),
    ['early right', 'early right'],
    'what comes later is known from the start',
  );
  same(
    spotsChosen([0, 900, 10, 900], [900, 0, 900, 9]),
    ['early left', 'early right'],
    'it goes where it has to',
  );
});

test('link: where nothing beside a line is free for its words, check says so', () => {
  const film = build(() => {
    const a = box('a');
    const b = box('b');
    const line = link(a, b, { label: 'a very long label for a line' });
    show(row(col(a, b, { label: 'pod', gap: 'near' }), box('c')), line);
    say`one two three four five.`;
  });
  same(
    problemsOf(film).filter((what) => /very long/.test(what)),
    [
      'there is no free place for "a very long label for a line" beside its line: it lies over box "c"',
    ],
  );
});

test('link: its label keeps clear of the edge of a frame when there is another place beside the line', () => {
  const across = [
    [0, 200],
    [400, 200],
  ];
  const besideMiddle = { x: 190, y: 100, w: 400, h: 300 };
  const words = wordsAt(across, bestSpot(across, 90, { edges: [besideMiddle] }), 90);
  ok(
    right(words) < 190 || words.x > 194,
    `words from ${words.x} to ${right(words)} across the edge of a frame at 190`,
  );

  const CLEAR_PX = 13;
  for (const [width, lean] of [
    [90, 0],
    [130, 0],
    [200, 0],
    [90, 300],
  ]) {
    const down = [
      [100, 100],
      [100 + lean, 700],
    ];
    const frame = { x: 100 + lean / 2 + 20, y: 380, w: 600, h: 500 };
    const place = wordsAt(down, bestSpot(down, width, { edges: [frame] }), width);
    const isInside = place.x > frame.x + CLEAR_PX && place.y > frame.y + CLEAR_PX;
    const isOutside = right(place) < frame.x - CLEAR_PX || bottom(place) < frame.y - CLEAR_PX;
    ok(isInside || isOutside, `${width} px of words at the edge: ${JSON.stringify(place)}`);
  }
});

test('link: a line that is clear of the title of its frame ends in the middle of its thing, also when a long word travels on it', () => {
  let web;
  let line;
  const film = build(() => {
    const server = box('server');
    web = box('web: 192.0.2.20');
    const shop = row(box('cart'), box('web'), { label: 'pod in shop' });
    const blog = row(box('articles'), web, { label: 'pod in blog' });
    line = link(web, server);
    show(col(server, row(shop, blog)), line);
    say`One ${() => line.send('web.shop.svc.cluster')}two three four five.`;
  });
  const [[x]] = wayAt(film, line, 0.9);
  near(x, middleX(placeAt(film, web, 0.9)), 1);
});
