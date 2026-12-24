// The part `plane`: vectors, and the matrices that turn, lean and stretch it.
import { test } from 'node:test';
import { add, plane, say, show } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { middle, momentsBetween, placeAt } from '../support/probe.js';
import { toldBy } from '../support/told.js';

/** The rows of a matrix, as apply() and to() take them. */
const matrix = (a, b, c, d) => [
  [a, b],
  [c, d],
];
const UNCHANGED = matrix(1, 0, 0, 1);
const SHEAR = matrix(1, 1, 0, 1);
const QUARTER_TURN = matrix(0, -1, 1, 0);

/** A plane that leans, goes back and turns; then two matrices follow each other at one word. */
function planeThatChanges() {
  let sheet;
  let first; // [1, 0]
  let sum; // two of the first and one of the second
  const film = build(() => {
    sheet = plane(4);
    first = sheet.vector(1, 0);
    const second = sheet.vector(0, 1);
    sum = sheet.vector(2, 1);
    show(sheet);
    add(first, second, sum);
    say`Lean ${() => sheet.apply(SHEAR)}over a little bit. Then ${() => sheet.to(UNCHANGED)}back to the start again. Now ${() => sheet.apply(QUARTER_TURN)}turn it round by a quarter.`;

    const threeInOnePlace = () => {
      sheet.to(UNCHANGED);
      sheet.apply(matrix(2, 0, 0, 2));
      sheet.apply(matrix(1, 0, 0, 0.5));
    };
    say`Two ${threeInOnePlace}in one place follow each other and all are seen.`;
  });
  return { film, sheet, first, sum, changes: sheet.tracks.go.keys };
}

test('plane: a shear leaves the first vector exactly still', () => {
  const { film, first, changes } = planeThatChanges();
  same(problemsOf(film), []);

  const [shear, back] = changes;
  const still = placeAt(film, first, shear.t);
  for (const t of momentsBetween(shear.t, back.t + back.d))
    same(placeAt(film, first, t), still, 'the first vector');
});

test('plane: a vector stays the same sum of the first two, whatever the plane does', () => {
  const { film, sheet, sum } = planeThatChanges();

  for (const t of momentsBetween(0, film.duration))
    film.at(t, () => {
      const [[a, b], [c, d]] = sheet.matrix;
      near(sum.x, 2 * a + b, 1e-9, 'x is not two of the first and one of the second');
      near(sum.y, 2 * c + d, 1e-9, 'y is not two of the first and one of the second');
    });
});

test('plane: a turn keeps lengths and areas', () => {
  const { film, sheet, first, changes } = planeThatChanges();

  const turn = changes[2];
  for (const t of momentsBetween(turn.t, turn.t + turn.d))
    film.at(t, () => {
      near(Math.hypot(first.x, first.y), 1, 1e-9, 'its length');
      near(sheet.det, 1, 1e-9, 'the size of a square');
    });
});

test('plane: matrices given at one word follow each other, and end in their product', () => {
  const { film, sheet, changes } = planeThatChanges();

  const [back, larger, flatter] = changes.slice(3);
  near(larger.t, back.t + back.d, 1e-9, 'the second does not wait for the first');
  near(flatter.t, larger.t + larger.d, 1e-9, 'the third does not wait for the second');
  const atTheEnd = film.at(film.duration, () => sheet.matrix.flat());
  same(
    atTheEnd.map((v) => Number(v.toFixed(9))),
    [2, 0, 0, 1],
  );
});

test('plane: a turn never squashes the plane, a mirror and a flat one go straight', () => {
  const cases = [
    { name: 'half a turn', goal: matrix(-1, 0, 0, -1), leastArea: 1 },
    { name: 'a quarter turn, twice as large', goal: matrix(0, -2, 2, 0), leastArea: 1 },
    { name: 'a turn that leans a little', goal: matrix(0.2, -1, 1, 0.3), leastArea: 0.9 },
    { name: 'a mirror', goal: matrix(1, 0, 0, -1), leastArea: -1 },
    { name: 'a flat one', goal: matrix(1, 1, 1, 1), leastArea: 0 },
  ];
  for (const { name, goal, leastArea } of cases) {
    let sheet;
    const film = build(() => {
      sheet = plane(4);
      show(sheet);
      say`Go ${() => sheet.apply(goal)}there and stay for a bit.`;
    });

    const areas = momentsBetween(0, film.duration).map((t) => film.at(t, () => sheet.det));
    const least = Math.min(...areas);
    ok(least > leastArea - 0.05, `${name}: down to ${least}`);
    const lowerLeft = film.at(film.duration, () => sheet.matrix[1][0]);
    near(lowerLeft, goal[1][0], 1e-9, name);
    same(problemsOf(film), []);
  }
});

test('plane: vectors add tip to tail, also while the plane leans', () => {
  let second;
  let sum;
  const film = build(() => {
    const sheet = plane(4);
    const first = sheet.vector(1, 1);
    second = sheet.vector(2, 0, { from: first });
    sum = sheet.vector(3, 1);
    show(sheet);
    add(first, second, sum);
    say`Lean ${() => sheet.apply(matrix(1, 0.5, 0, 1))}over.`;
  });

  for (const t of [0.2, 1, film.duration]) {
    const [tipX, tipY] = middle(placeAt(film, second, t));
    const [sumX, sumY] = middle(placeAt(film, sum, t));
    near(tipX, sumX, 1e-6, 'the two do not lead where the sum does');
    near(tipY, sumY, 1e-6, 'the two do not lead where the sum does');
  }
});

test('plane: a place goes along with the plane', () => {
  let vector;
  let place;
  const film = build(() => {
    const sheet = plane(4);
    vector = sheet.vector(3, 1);
    place = sheet.at(3, 1);
    show(sheet);
    add(vector);
    say`Lean ${() => sheet.apply(matrix(1, 0.5, 0, 1))}over.`;
  });

  for (const t of [0.2, 1, film.duration]) {
    const [tipX] = middle(placeAt(film, vector, t));
    const [placeX] = middle(placeAt(film, place, t));
    near(placeX, tipX, 1e-6, 'it is not at the tip of its vector');
  }
});

test('plane: mistakes are told', () => {
  const film = build(() => {
    const sheet = plane(3);
    show(sheet);
    const mistakes = () => {
      sheet.apply([1, 2]);
      sheet.vector('a');
      sheet.at('x');
    };
    say`No ${mistakes}way.`;
  });

  same(toldBy(film), [
    '[1, 2] is not a matrix',
    "a vector needs two numbers, not 'a'",
    "plane has no piece 'x'",
  ]);
});
