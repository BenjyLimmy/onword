// The part `cells`: their size, how they are filled and emptied, how many there are, and walls between them.
import { test } from 'node:test';
import { box, cells, col, link, row, say, show, text, value } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { wayAt } from '../support/links.js';
import {
  bottom,
  cueAt,
  drawnFor,
  momentsBetween,
  placeAt,
  propAt,
  right,
} from '../support/probe.js';
import { expectAmong } from '../support/problems.js';
import { textNamed } from '../support/screen.js';
import { toldBy } from '../support/told.js';

const FILLER = 'and there is some time to look at it';

const hueAt = (film, cell, t) => propAt(film, cell, 'hue', t);
const widthAt = (film, heap, t) => placeAt(film, heap.at(1), t).w;

test('cells: a scattered fill goes on while the words are said, and leaves out the one that is excepted', () => {
  let heap;
  const film = build(() => {
    heap = cells(100, { columns: 10 });
    show(heap);
    say`Now ${() => heap.fill(100, { as: 'good', order: 'scatter', except: 47 })}they come back one by one ${FILLER}. ${() => heap.at(47).as('bad')}This one is late.`;
  });

  const placesWithoutHue = (t) =>
    heap.kids.flatMap((cell, i) => (hueAt(film, cell, t) ? [] : [i + 1]));
  same(placesWithoutHue(film.cues[1].t), [47]);
  const halfWay = 100 - placesWithoutHue(cueAt(film, 0, 'they') + 1.6).length;
  ok(halfWay > 25 && halfWay < 75, `half way: ${halfWay}`);
  const late = hueAt(film, heap.at(47), film.duration);
  ok(late === film.colours.bad, `the late one is ${late}`);
  same(problemsOf(film), []);
});

test('cells: a small icon without a colour takes one and gives it back, and is seen all the while', () => {
  let heap;
  const film = build(() => {
    heap = cells(300, { icon: 'lock' });
    show(heap);
    say`Now ${() => heap.at(3).as('bad')}one of them is red, ${() => heap.at(3).as(null)}and then it is not.`;
  });

  ok(placeAt(film, heap.at(3), 0).w < 56, 'it is not small');
  for (const { t, d } of film.events.filter(({ kind }) => kind === 'change'))
    for (const at of momentsBetween(t, t + d)) {
      const [icon] = drawnFor(film, heap.at(3), at).filter(({ kind }) => kind === 'icon');
      ok(icon, `no icon at ${at}`);
    }
  same(problemsOf(film), []);
});

test('cells: the count of the filled ones follows a value', () => {
  let heap;
  const film = build(() => {
    const level = value(2);
    heap = cells(10);
    heap.empty();
    heap.fill(level);
    show(heap);
    say`Now ${() => level.to(7)}more of them come ${FILLER}.`;
  });

  const filledAt = (t) => heap.kids.reduce((sum, cell) => sum + propAt(film, cell, 'on', t), 0);
  near(filledAt(0.6), 2, 0.01);
  near(filledAt(film.duration), 7, 0.01);
  same(problemsOf(film), []);
});

test('cells: to(n) adds and takes away until there are n', () => {
  let heap;
  const film = build(() => {
    heap = cells(4, { icon: 'server' });
    show(heap);
    say`Now ${() => heap.to(6)}more of them come ${FILLER}. ${() => heap.to(3)}Then fewer of them ${FILLER}.`;
  });

  same(heap.kids.length, 3);
  same(problemsOf(film), []);
});

test('cells: reset wins over a fill that is still going on', () => {
  let heap;
  const film = build(() => {
    heap = cells(50);
    show(heap);
    say`Now ${() => heap.fill(50, { as: 'good' })}they fill up. ${() => heap.reset()}Again ${FILLER}.`;
  });

  const hues = heap.kids.map((cell) => hueAt(film, cell, film.duration));
  same(hues.filter(Boolean), [], 'after reset:');
});

test('cells: when more come in steps, those that are there keep to each other and nobody flies past another', () => {
  let heap;
  const film = build(() => {
    heap = cells(3);
    show(heap);
    say`one ${() => heap.to(30)}two three four five ${() => heap.to(300)}six seven eight nine.`;
  });

  /** Where the thirty stand, seen from the first of them, in cells. */
  const [first, ...others] = heap.members.keys[0].to;
  const formationAt = (t) => {
    const origin = placeAt(film, first, t);
    return others.map((cell) => {
      const { x, y } = placeAt(film, cell, t);
      return [(x - origin.x) / origin.w, (y - origin.y) / origin.w].map(
        (cells) => +cells.toFixed(3),
      );
    });
  };
  const grows = film.cues[1].t;
  const before = formationAt(grows - 0.01);
  for (const t of momentsBetween(grows, film.duration, 0.1))
    same(formationAt(t), before, `at ${t.toFixed(1)}`);

  const places = heap.kids.map((cell) => {
    const { x, y } = placeAt(film, cell, film.duration);
    return `${Math.round(x)},${Math.round(y)}`;
  });
  same(new Set(places).size, 300, 'each has its own place');
});

test('cells: with an icon they are tiles or icons alone for the whole film, also when they get smaller in the middle of it', () => {
  /** Eight large cells; the boxes that come beside them make them small. */
  const cellsBeside = (...boxes) => {
    let heap;
    const film = build(() => {
      heap = cells(8, { icon: 'cube', columns: 8, size: 'l' });
      show(row(heap));
      const makeSmall = () => {
        if (boxes.length) show(row(heap, ...boxes.map((name) => box(name))));
      };
      say`One two three ${makeSmall}four five six seven eight nine ten.`;
    });
    const hasCard = (t) =>
      drawnFor(film, heap.at(1), t).some(
        (item) => item.kind !== 'icon' && item.x1 - item.x0 > widthAt(film, heap, t) * 0.6,
      );
    return { hasCard, width: (t) => widthAt(film, heap, t), end: film.duration - 0.05 };
  };

  const small = cellsBeside('a long name of one', 'a long name of two', 'a long name of three');
  const [before, after] = [0.2, small.end].map(small.width);
  ok(before > 95 && after < 90, `they do not get small: ${before}, ${after}`);
  same(small.hasCard(0.2), small.hasCard(small.end));
  same(small.hasCard(0.2), false, 'small ones have no card:');
  same(cellsBeside().hasCard(0.2), true, 'large ones have:');
});

test('cells: all that are seen together have one size, however many there are', () => {
  const SLACK_PX = 2;
  let growing;
  let steady;
  const film = build(() => {
    growing = cells(1, { columns: 10 });
    steady = cells(4, { columns: 10 });
    show(row(growing, steady));
    say`One ${() => growing.to(100)}two three four five six seven eight.`;
  });

  same(problemsOf(film), []);
  for (const t of [0.4, film.duration]) {
    const [one, other] = [growing, steady].map((heap) => widthAt(film, heap, t));
    ok(Math.abs(one - other) < SLACK_PX, `at ${t}: ${one} and ${other}`);
  }
});

test('cells: two heaps of one named size are equally large, also when one has a label or stands lower', () => {
  let named;
  let plain;
  const film = build(() => {
    named = cells(12, { columns: 3, size: 'l', label: 'a heap with a name' });
    plain = cells(12, { columns: 3, size: 'l' });
    const servers = ['a', 'b', 'c', 'd'].map((name) => box(name, { icon: 'server', size: 'm' }));
    show(col(row(col(text('one'), text('two'), text('three'), named), plain), row(...servers)));
    say`One two three.`;
  });

  near(widthAt(film, named, 1), widthAt(film, plain, 1), 0.5, 'cells of the two heaps');
});

test('cells: always square, equally large in one picture, and as large as the author says', () => {
  const SMALL_CELL_PX = 48;
  let one;
  let sixteen;
  let small;
  const film = build(() => {
    one = cells(1, { label: 'one' });
    sixteen = cells(16);
    small = cells(3, { size: 's' });
    show(row(one, sixteen, small));
    say`one`;
  });

  const [cellOfOne, cellOfSixteen, smallCell] = [one, sixteen, small].map((heap) =>
    placeAt(film, heap.at(1), 0.5),
  );
  for (const cell of [cellOfOne, cellOfSixteen, smallCell]) near(cell.w, cell.h, 0.01);
  near(cellOfOne.w, cellOfSixteen.w, 0.01);
  near(smallCell.w, SMALL_CELL_PX * smallCell.k, 6);
});

test('cells: a thousand of them have room beside a text, and are square', () => {
  let heap;
  const film = build(() => {
    heap = cells(1000);
    show(row(heap, text('a thousand')));
    say`one`;
  });

  same(problemsOf(film), []);
  const cell = placeAt(film, heap.at(1), 0.5);
  near(cell.w, cell.h, 0.01);
});

test('cells: most(4) is a wall after the fourth place, least(3) a line under the first three; they move and go', () => {
  let upper;
  let lower;
  const film = build(() => {
    upper = cells(6, { columns: 6, as: 'good' });
    lower = cells(6, { columns: 6 });
    show(col(upper, lower));
    const setBounds = () => {
      upper.most(4, { as: 'good' });
      lower.least(3);
    };
    const takeAway = () => {
      upper.most(null);
      lower.least(null);
    };
    say`One ${setBounds}two three four five. ${() => upper.most(5)}Six seven eight nine. ${takeAway}Ten eleven twelve.`;
  });

  same(problemsOf(film), []);
  const boundsAt = (t) =>
    inspect(film.frame(t)).filter(
      (item) =>
        item.kind === 'path' && item.stroke && !item.fill && item.width >= 5 && item.alpha > 0.5,
    );
  const wallAt = (t) => boundsAt(t).find((bound) => bound.x1 - bound.x0 < 2);
  const lineAt = (t) => boundsAt(t).find((bound) => bound.y1 - bound.y0 < 2);

  const stands = film.cues[0].t + 0.9;
  const [wall, line] = [wallAt(stands), lineAt(stands)];
  const fifth = placeAt(film, upper.at(5), stands);
  near(wall.x0, fifth.x, 1);
  near(wall.y1 - wall.y0, fifth.h, 2);
  const [first, third] = [1, 3].map((i) => placeAt(film, lower.at(i), stands));
  ok(line.y0 >= bottom(first), `the line is not under them: ${JSON.stringify(line)}`);
  ok(
    line.x0 >= first.x && line.x1 <= right(third) && line.x1 > third.x,
    `it does not end under the third: ${JSON.stringify(line)}`,
  );

  const hasMoved = film.cues[1].t + 1.2;
  near(wallAt(hasMoved).x0, placeAt(film, upper.at(6), hasMoved).x, 1);
  same(boundsAt(film.duration - 0.05).length, 0);
});

test('cells: a wall after a place that is not there is refused', () => {
  const film = build(() => {
    const heap = cells(3);
    show(heap);
    heap.most(4);
  });

  expectAmong(toldBy(film), /there is no place 4, it has 3/);
});

test('cells: with free places in their only row, the label and a line keep to those that are there', () => {
  let heap;
  let line;
  const film = build(() => {
    const web = box('web');
    heap = cells(1, { columns: 4, label: 'client' });
    line = link(web, heap);
    show(col(web, heap), line);
    say`Now ${() => heap.to(4)}there are four of them ${FILLER}. ${() => heap.keep([3, 4])}Two are left in the end.`;
  });
  const isOverAll = (t) => {
    const cellsNow =
      heap.kids.length && heap.pieces.filter((cell) => film.at(t, () => film.presence(cell)) > 0.9);
    const from = Math.min(...cellsNow.map((cell) => placeAt(film, cell, t).x));
    const to = Math.max(...cellsNow.map((cell) => right(placeAt(film, cell, t))));
    const label = textNamed(film, t, 'client');
    near((label.x0 + label.x1) / 2, (from + to) / 2, 2);
    near(wayAt(film, line, t).at(-1)[0], (from + to) / 2, 2);
    return (from + to) / 2;
  };

  const first = isOverAll(0.5);
  const four = isOverAll(cueAt(film, 0, 'Two') - 0.3);
  const kept = isOverAll(film.duration - 0.5);
  ok(first < four - 50, 'one stands where the first of four will stand');
  near(kept, four, 1);
  same(problemsOf(film), []);
});

test('cells: a value fills beside another colour, which gives way and comes back', () => {
  let notes;
  const film = build(() => {
    const rent = value(4);
    notes = cells(10).fill(10, { as: 'good' });
    notes.at(10).empty();
    notes.fill(rent, { as: 'bad' });
    show(notes);
    say`Now ${() => rent.to(7)}more of it is rent ${FILLER}. ${() => rent.to(2)}And now less ${FILLER}.`;
  });

  const huesAt = (t) =>
    notes.kids.map((cell) =>
      propAt(film, cell, 'on', t) ? hueAt(film, cell, t).replace(/(.).*/, '$1') : '-',
    );
  same(huesAt(0.6).join(''), 'rrrrggggg-');
  same(huesAt(cueAt(film, 0, 'And')).join(''), 'rrrrrrrgg-');
  same(huesAt(film.duration).join(''), 'rrggggggg-');
});

test('cells: a colour for all of them is one for each, also for those that had their own', () => {
  let heap;
  const film = build(() => {
    heap = cells(4);
    heap.at(2).as('bad');
    show(heap);
    say`Now ${() => heap.as('good')}all of them are fine ${FILLER}. ${() => heap.as(null)}And now they are plain.`;
  });

  const facesAt = (t) =>
    heap.kids.map((cell) => propAt(film, cell, 'hue', t) ?? heap.now.as ?? null);
  same(facesAt(0.5), [null, 'red', null, null]);
  same(facesAt(cueAt(film, 0, 'And') - 0.1), ['green', 'green', 'green', 'green']);
  same(facesAt(film.duration), [null, null, null, null]);
});
