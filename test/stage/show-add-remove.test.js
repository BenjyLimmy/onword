// show, add, remove, insert and swap: what is in the picture afterwards.
import { test } from 'node:test';
import { add, all, axes, box, code, col, list, remove, row, say, show } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { expectAlwaysSeen } from '../support/movement.js';
import { bottom, cueAt, middleX, placeAt } from '../support/probe.js';

const isThere = (film, thing, t) => placeAt(film, thing, t).here === 1;
const isGone = (film, thing, t) => placeAt(film, thing, t).here === 0;

test('all: a verb goes to each at the same word, and what comes next waits for all of them', () => {
  let boxes;
  const film = build(() => {
    boxes = ['a', 'b', 'c'].map((name) => box(name));
    const [a, b, c] = boxes;
    show(row(a, b, c));
    say`One ${() => all(a, [b, c]).as('good')}two three four.`;
  });

  for (const { tracks } of boxes) {
    same(tracks.as.target(), 'green');
    near(tracks.as.keys.at(-1).t, cueAt(film, 0, 'two'), 0.001);
  }
  same(problemsOf(film), []);
});

test('all: a layout and remove() take it', () => {
  let a;
  let b;
  let c;
  const film = build(() => {
    [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
    show(col(all(a, b), c));
    say`One ${() => remove(all(a, b))}two three four five six.`;
  });
  const end = film.duration;

  ok(isThere(film, a, 0), 'a is not shown');
  ok(isGone(film, a, end) && isGone(film, b, end), 'a or b stays');
  ok(isThere(film, c, end), 'c went with them');
  same(problemsOf(film), []);
});

test('swap: the fresh part stands where the old one stood', () => {
  let old;
  let fresh;
  let cards;
  const film = build(() => {
    old = box('bb');
    fresh = box('dd');
    cards = row(box('aa'), old, box('cc'));
    show(cards);
    say`One ${() => cards.swap(old, fresh)}two three four five six.`;
  });

  near(middleX(placeAt(film, fresh, film.duration)), middleX(placeAt(film, old, 0)), 2);
  same([placeAt(film, old, film.duration).here, cards.kids.length], [0, 3]);
  same(problemsOf(film), []);
});

test('show: after remove in one function it does not bring back what was taken off', () => {
  let curve;
  const film = build(() => {
    const chart = axes({ x: [0, 10], y: [0, 10] });
    curve = chart.curve((x) => x);
    show(chart, curve);
    say`One two three four five ${() => {
      remove(curve);
      show(row(chart, box('b')));
    }}six seven eight nine ten.`;
  });

  ok(placeAt(film, curve, film.pictures[1].t - 0.01).here > 0.5, 'it was never there');
  same(placeAt(film, curve, film.duration).here, 0);
});

test('add: what is too wide for the side goes below', () => {
  let first;
  let second;
  const film = build(() => {
    const letters = [...'abcdefghijklm'];
    first = list(letters, { across: true });
    second = list(letters, { across: true });
    show(first);
    say`One ${() => add(second)}two three four five six.`;
  });

  ok(
    placeAt(film, second, film.duration).y > bottom(placeAt(film, first, film.duration)),
    'it stands beside it',
  );
  same(problemsOf(film), []);
});

test('add: what makes the picture too wide is named', () => {
  const film = build(() => {
    const [first, second] = ['first', 'second'].map((label) => code('x'.repeat(44), { label }));
    const cards = row(first);
    show(row(cards, box('x')));
    say`One ${() => cards.add(second)}two three four five six.`;
  });

  const problems = film.problems.map((problem) => problem.what);
  ok(
    problems.some((what) => /wider/.test(what) && /second/.test(what)),
    JSON.stringify(problems),
  );
});

test('layout: insert(i, x) and add(x, { before }) put a part among the others, which make room', () => {
  for (const put of [
    (column, thing) => column.insert(2, thing),
    (column, thing, next) => column.add(thing, { before: next }),
    (column, thing) => column.insert(-2, thing),
  ]) {
    let column;
    let a;
    let b;
    let inserted;
    let given;
    const film = build(() => {
      a = box('a');
      b = box('b');
      inserted = box('d');
      column = col(a, b, box('c'));
      show(column);
      say`One ${() => {
        given = put(column, inserted, b);
      }}two three four five six.`;
    });

    ok(given === inserted, 'it does not give what was put in');
    same(column.kids.map((kid) => kid.text).join(''), 'adbc');
    const [above, middle, below] = [a, inserted, b].map((one) => placeAt(film, one, film.duration));
    ok(above.y < middle.y && middle.y < below.y, 'it does not stand between a and b');
    near(middle.here, 1);
    expectAlwaysSeen(film, b);
    same(problemsOf(film), []);
  }
});

test('layout: a wrong place is named with the right ones', () => {
  const problemsWith = (put) => {
    const film = build(() => {
      const cards = row(box('a'), box('b'));
      show(cards);
      say`One ${() => put(cards)}two three.`;
    });
    return film.problems.map((problem) => `${problem.what}: ${problem.fix}`).join();
  };

  const tooFar = problemsWith((cards) => cards.insert(9, box('x')));
  ok(/has no place 9: it holds 2: give 1 to 3/.test(tooFar), tooFar);
  const beforeStranger = problemsWith((cards) => cards.add(box('x'), { before: box('y') }));
  ok(/box "y" is not in row.*box "a", box "b"/.test(beforeStranger), beforeStranger);
});

test('show: a picture of nothing is told, and the check still runs', () => {
  for (const things of [[], [[]]]) {
    const film = build(() => {
      show(box('a'));
      say`One two three.`;
      show(...things);
      say`Four five six.`;
    });
    ok(problemsOf(film).includes('show() with nothing in it'), JSON.stringify(problemsOf(film)));
  }
});
