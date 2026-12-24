// What check says about the lines between parts: where they run, what they cross and how long they are.
import { test } from 'node:test';
import { add, box, col, grid, link, list, remove, row, say, show, table } from 'onword';
import { check } from '../../src/check/check.js';
import { story } from '../../src/check/index.js';
import { inOneRow } from '../../src/layout/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, everyProblem, problemsOf } from '../support/build.js';
import { wayAt } from '../support/links.js';
import { placeAt, right } from '../support/probe.js';
import { expectAmong, expectText } from '../support/problems.js';

test('link: one that leaves the frame in which both its ends stand is named, one that stays in it is not', () => {
  const filmWith = (linksBetween) =>
    build(() => {
      const [a, middle, b] = ['a', 'a long name between', 'b'].map((name) => box(name));
      show(row(box('you'), row(a, middle, b, { label: 'node 1' })), ...linksBetween(a, middle, b));
      say`One two three.`;
    });
  const roundTheMiddle = filmWith((a, _middle, b) => [link(a, b)]);
  const throughTheMiddle = filmWith((a, middle, b) => [link(a, middle), link(middle, b)]);

  expectAmong(problemsOf(roundTheMiddle), /leaves row "node 1", in which both stand/);
  same(problemsOf(throughTheMiddle), []);
});

test('check: a line that a new picture did not name stays with its two ends, and the storyboard says so', () => {
  const film = build(() => {
    const a = box('a');
    const b = box('b');
    const line = link(a, b);
    show(row(a, b), line);
    say`One two ${() => show(col(a, b))}three four five.`;
  });
  check(film);

  expectText(JSON.stringify(story(film)[0].lasting), /still there: link from/);
});

test('check: a line that goes round its own part, on the side away from its target', () => {
  const problemsOfLine = (request, options) => {
    const film = build(() => {
      const requests = [1, 2, 3].map((i) => box(`request ${i}`));
      const proxy = box('proxy', { size: 's' });
      const rules = table(
        ['host', 'path', 'service'],
        [
          ['a.example', '/', 'web'],
          ['b.example', '/api', 'api-server'],
        ],
      );
      const line = link(requests[request - 1], proxy, options);
      show(row(col(...requests), col(proxy, rules), { gap: 'far' }), line);
      say`One two three four five.`;
    });
    return everyProblem(film).filter((problem) => /the line from/.test(problem));
  };

  const [found, ...more] = problemsOfLine(1, { from: 'left' });
  expectText(
    found,
    /request 1" to .*"proxy" goes round .*"request 1" on the side away from its target \(left\)/,
  );
  same(more, []);
  same(problemsOfLine(1, {}), []);
  same(problemsOfLine(2, {}), []);
});

test('check: the repair for a line that has to go through or round something names an arrangement that works', () => {
  const pictureWith = (arrange) => {
    let direct;
    const film = build(() => {
      const parts = { client: box('client', { icon: 'server' }) };
      parts.names = list(['store 1', 'store 2'], { label: 'names' });
      for (const name of ['store 1', 'store 2']) parts[name] = list([], { label: name });
      const { client, names } = parts;
      direct = link(client, parts['store 2'], { label: 'open connection' });
      const others = ['store 1', 'store 2'].map((name) => link(names.at(name), parts[name]));
      show(arrange(parts), link(client, names), ...others, direct);
      say`One two three four five six.`;
    });
    return { film, direct };
  };
  const { film, direct } = pictureWith((p) =>
    row(p.client, col(p.names), col(p['store 1'], p['store 2'])),
  );
  const repair = film.at(1, () => inOneRow(film, ...direct.ends));
  same(
    repair,
    'put the two in one row, and what stands between them above it: col(row("names", "store 1"), row("client", "store 2"))',
  );

  const mended = pictureWith((p) => col(row(p.names, p['store 1']), row(p.client, p['store 2'])));
  same(wayAt(mended.film, mended.direct, 1).length, 2, 'points of the direct line:');
  same(problemsOf(mended.film), []);
});

test('check: the repair of a line names what is wrong with it: the side its author chose, or what stands between', () => {
  const repairsOf = (arrange) => {
    const film = build(() => {
      const [a, b, m] = ['a', 'b', 'm'].map((name) => box(name));
      show(...arrange(a, b, m));
      say`One two three.`;
    });
    check(film);
    return film.problems.filter(({ what }) => /the line from/.test(what)).map(({ fix }) => fix);
  };
  same(
    repairsOf((a, b) => [row(a, b), link(a, b, { from: 'left' })]),
    ["leave from: 'left' out, then the line finds its sides itself"],
  );
  same(
    repairsOf((a, b, m) => [row(a, m, b), link(a, b, { from: 'right', to: 'left' })]),
    ['put the two in one row, and what stands between them above it: col("m", row("a", "b"))'],
  );
});

test('check: a repair keeps to one row or column, and says where the others stand', () => {
  const repairOf = (arrange) => {
    let ends;
    const film = build(() => {
      const [a, b, m, n, x] = ['a', 'b', 'm', 'n', 'x'].map((name) => box(name));
      ends = [a, b];
      show(arrange({ a, b, m, n, x }));
      say`One two three.`;
    });
    return film.at(1, () => inOneRow(film, ...ends));
  };
  const cases = [
    [({ a, b, m }) => row(a, m, b), 'above it: col("m", row("a", "b"))'],
    [({ a, b, m, x }) => row(x, b, m, a), 'above it: col("m", row("x", "b", "a"))'],
    [({ a, b, m, x }) => row(a, m, col(b, x)), 'below it: col(row("a", "b"), row("m", "x"))'],
    [({ a, b, m }) => col(a, m, b), 'left of it: row("m", col("a", "b"))'],
    [
      ({ a, b, m, n, x }) => row(a, m, col(n, b, x)),
      'above and below it: col(row("m", "n"), row("a", "b"), "x")',
    ],
  ];
  for (const [arrange, repair] of cases) same(repairOf(arrange).split('between them ')[1], repair);
  same(
    repairOf(({ a, b }) => row(a, b)),
    null,
    'nothing stands between:',
  );
  same(
    repairOf(({ a, b, m, n }) => row(a, m, grid(2, b, n))),
    null,
  );
});

test('check: a line that crosses another one is named', () => {
  const film = build(() => {
    const left = [1, 2, 3, 4].map((i) => box(`a${i}`));
    const opposite = [1, 2, 3, 4].map((i) => box(`b${i}`));
    show(
      row(col(...left), col(...opposite)),
      left.map((from, i) => link(from, opposite[3 - i])),
    );
    say`one two three four five six seven`;
  });

  expectAmong(
    problemsOf(film),
    /^the line from box "a\d" to box "b\d" crosses the line from box "a\d" to box "b\d"$/,
  );
});

test('link: one to a part in a frame with a long title finds a way past the title', () => {
  const film = build(() => {
    const deployment = box('Deployment');
    const pod = box('p', { size: 's' });
    const node = col(pod, { label: 'a node with a very long name' });
    show(row(box('x'), col(deployment, node), box('y')), link(deployment, pod));
    say`one two three four five six seven`;
  });

  same(problemsOf(film), []);
});

test('link: one that is too short to be seen as a line is named, one that comes between neighbours gets its room', () => {
  const filmWith = (layoutOf) =>
    build(() => {
      const a = box('a');
      const b = box('b');
      const line = link(a, b);
      show(layoutOf(a, b));
      say`One ${() => add(line)}two three four.`;
    });
  const fromCornerToCorner = filmWith((a, b) => grid(2, a, box('x'), box('y'), b, { gap: 'near' }));
  const betweenNeighbours = filmWith((a, b) => col(a, b, { gap: 'none' }));

  expectAmong(problemsOf(fromCornerToCorner), /is only \d+ px long/);
  same(problemsOf(betweenNeighbours), []);
});

test('layout: a link has room, stops at both parts and leaves with one of them', () => {
  const GAP_PX = 12; // between a line and the part it stops at
  let a;
  let b;
  let line;
  const film = build(() => {
    a = box('a');
    b = box('b');
    line = link(a, b, { label: 'a long label here' });
    show(row(a, b), line);
    say`One ${() => remove(b)}two three four five.`;
  });
  const one = placeAt(film, a, 0);
  const other = placeAt(film, b, 0);
  const room = other.x - right(one);
  const [from, to] = film.at(0, () => {
    film.frame(0);
    return line.s.stops.map(([x]) => x * film.scales[0].k);
  });

  ok(room > 300, `only ${room} px`);
  near(from, right(one) + GAP_PX * one.k, 0.1);
  near(to, other.x - GAP_PX * one.k, 0.1);
  near(placeAt(film, line, film.duration).here, 0);
});
