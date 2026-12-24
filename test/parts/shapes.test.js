// The part `shapes`: cutting, moving, turning, copying and measuring figures in one unit.
import { test } from 'node:test';
import { add, all, box, say, shapes, show } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { expectInsideFrames } from '../support/movement.js';
import { momentsBetween, textsAt, wordStart } from '../support/probe.js';
import { expectAmong } from '../support/problems.js';

/** The outlines of a shape at second t, as lists of [x, y] in units. */
const ringsAt = (film, shape, t) => film.at(t, () => shape.geometry().rings);

const ringArea = (ring) =>
  ring.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = ring[(i + 1) % ring.length];
    return sum + (x * nextY - nextX * y) / 2;
  }, 0);

const areaAt = (film, shape, t) =>
  Math.abs(ringsAt(film, shape, t).reduce((sum, ring) => sum + ringArea(ring), 0));

/** Where a shape begins and ends: [left, right, lowest, highest], in units. */
function boundsAt(film, shape, t) {
  const points = ringsAt(film, shape, t).flat();
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
}

test('shapes: a cut circle keeps its area, and its rim does not tear, however it is opened, laid and folded', () => {
  const HOLE = 0.12; // in radii: further than that two points of the rim are not neighbours
  let circle;
  const film = build(() => {
    const board = shapes();
    circle = board.circle(1);
    show(board, circle);
    say`one ${() => circle.cut(8)}two three four ${() => circle.open('top')}five six seven ${() => circle.open('bottom')}eight nine ten.`;
    say`Now ${() => circle.lay()}a b c d ${() => circle.cut(16)}e f g. Then ${() => circle.cut(64)}h i j k l ${() => circle.fold()}m n o p q`;
  });

  same(problemsOf(film), []);
  for (const t of momentsBetween(0, film.duration, 0.1)) {
    const { halves } = film.at(t, () => circle.geometry().own.form);
    for (const { rim } of halves) {
      const steps = rim.slice(1).map(([x, y], i) => Math.hypot(x - rim[i][0], y - rim[i][1]));
      for (const step of steps)
        ok(step < HOLE, `at ${t.toFixed(1)} the rim has a hole of ${step.toFixed(2)}`);
      const length = steps.reduce((sum, step) => sum + step, 0);
      near(length, Math.PI, 0.02, `half the rim at ${t.toFixed(1)}`);
    }
  }
  near(areaAt(film, circle, 0), Math.PI, 0.01, 'the area before');
  near(areaAt(film, circle, film.duration), Math.PI, 0.01, 'the area after');
});

/** Four squares round the middle of a circle, and the corners of them that the circle leaves free. */
function squaresRoundCircle() {
  let square;
  let copies;
  let corners;
  const film = build(() => {
    const board = shapes();
    const circle = board.circle(1);
    square = board.square(1, { corner: [0, 0], as: 'bad', label: 'r^2' });
    show(board, circle, square);
    const copy = () => {
      copies = square.copy(3, { turn: 90, round: circle });
    };
    const takeCircleAway = () => {
      corners = all(square, copies).minus(circle);
      add(corners);
    };
    say`one two ${copy}three four five six. ${takeCircleAway}seven eight nine ten`;
  });
  return { film, squares: [square, ...copies], corners: [...corners] };
}

test('shapes: copies that are turned round a place stand round it, each with its words', () => {
  const { film, squares } = squaresRoundCircle();

  same(problemsOf(film), []);
  const quarters = squares.map((square) => {
    const [left, right, lowest, highest] = boundsAt(film, square, film.duration);
    const middle = [(left + right) / 2, (lowest + highest) / 2];
    return middle.map((units) => Math.sign(Math.round(units * 10)));
  });
  same(quarters, [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ]);
  const names = textsAt(film, film.duration).filter((item) => item.text === 'r');
  same(names.length, 4, 'every copy has its words');
});

test('shapes: what another shape leaves of a square has the right area, and lies on the square', () => {
  const { film, squares, corners } = squaresRoundCircle();

  for (const corner of corners)
    near(areaAt(film, corner, film.duration), 1 - Math.PI / 4, 0.01, 'a corner');

  const layers = film.drawn(film.duration).map((item) => item.node);
  const topSquare = Math.max(...squares.map((square) => layers.indexOf(square)));
  for (const corner of corners)
    ok(layers.indexOf(corner) > topSquare, 'a corner is drawn under a square');
});

test('shapes: move, turn round a place, moveTo a lower left corner after a turn, reset', () => {
  let rect;
  const film = build(() => {
    const board = shapes();
    rect = board.rect(2, 1, { corner: [0, 0] });
    show(board, rect);
    say`one ${() => rect.move(3, 0)}two three four five six ${() => rect.turn(90, { round: [4, 0.5] })}a b c d e.`;
    say`Now ${() => rect.moveTo({ corner: [0, 0] })}f g h i j. ${() => rect.reset()}k l m n o`;
  });

  same(problemsOf(film), []);
  const bounds = (t) => boundsAt(film, rect, t).map((units) => Number(units.toFixed(2)));
  same(bounds(wordStart(film, 1, 'f') - 0.2), [3.5, 4.5, -0.5, 1.5], 'moved and turned:');
  same(bounds(wordStart(film, 1, 'k') - 0.2), [0, 1, 0, 2], 'its corner at 0, 0:');
  same(bounds(film.duration), [0, 2, 0, 1], 'reset:');
});

test('shapes: words at a side are set like a formula and are as large as its own', () => {
  const film = build(() => {
    const board = shapes();
    const square = board.square(2);
    show(board, square);
    say`one ${() => square.label('left', 'a^2')}two ${() => square.label('bottom', 'width')}three`;
  });

  const texts = textsAt(film, film.duration);
  const [base, exponent, plain] = ['a', '2', 'width'].map((words) =>
    texts.find((item) => item.text === words),
  );
  ok(base && exponent && plain, `only ${texts.map((item) => item.text)}`);
  ok(exponent.size < base.size, 'the 2 is not raised');
  ok(plain.size >= 36, `plain words at ${plain.size} px`);
});

test('shapes: a change of scale keeps all of it in the frame, in one unit', () => {
  let square;
  let farSquare;
  const film = build(() => {
    const board = shapes();
    square = board.square(1);
    show(board, square);
    const addFarAway = () => {
      farSquare = board.square(1, { at: [6, 0] });
      add(farSquare);
    };
    say`one ${addFarAway}two three four five six seven`;
  });

  same(problemsOf(film), []);
  const drawn = film.drawn(film.duration).map((item) => item.node);
  ok(drawn.includes(square) && drawn.includes(farSquare), 'one of the two is not drawn');
  const [area, farArea] = [square, farSquare].map((shape) => areaAt(film, shape, film.duration));
  near(area, farArea, 1e-6);
});

/** What an author gets wrong, and a word of what is said about it. */
const MISTAKES = [
  {
    name: 'open before cut',
    make: (board) => board.circle(1),
    change: (circle) => circle.open(),
    said: /cut/,
  },
  {
    name: 'a cut into an odd number',
    make: (board) => board.circle(1),
    change: (circle) => circle.cut(7),
    said: /cut/,
  },
  {
    name: 'a place that is none',
    make: (board) => board.circle(1),
    change: (circle) => circle.moveTo('there'),
    said: /moveTo/,
  },
  {
    name: 'a side that is none',
    make: (board) => board.square(1),
    change: (square) => square.label('rim', 'x'),
    said: /rim/,
  },
  {
    name: 'a polygon of two points',
    make: (board) =>
      board.polygon([
        [0, 0],
        [1, 1],
      ]),
    change: () => {},
    said: /three points/,
  },
];
for (const { name, make, change, said } of MISTAKES)
  test(`shapes: ${name} is said`, () => {
    const film = build(() => {
      const board = shapes();
      const shape = make(board);
      show(board, shape);
      say`one ${() => change(shape)}two`;
    });

    expectAmong(problemsOf(film), said);
  });

test('shapes: the scale leaves room for what is held or stands at a place', () => {
  const PUT = {
    held: (place) => place.hold(box('own repo')),
    standing: (place) => place.put(box('own repo')),
  };
  for (const [name, putAt] of Object.entries(PUT))
    for (const hasShape of [true, false]) {
      const film = build(() => {
        const board = shapes();
        show(board, ...(hasShape ? [board.circle(1)] : []));
        say`One ${() => putAt(board.at(3, 1))}two three four five six.`;
      });
      expectInsideFrames(film);
      same(problemsOf(film), [], `${name}, ${hasShape ? 'beside a shape' : 'alone'}:`);
    }
});
