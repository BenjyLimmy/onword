// What is changed while its picture is not there is drawn rightly when that picture is shown again.
import { test } from 'node:test';
import { box, cells, col, list, row, say, show } from 'onword';
import { ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { momentsBetween, placeAt } from '../support/probe.js';

/** Shows a part, another picture and the part again; the part changes in sight or out of sight. */
function changedAndShownAgain(make, isInSight) {
  const film = build(() => {
    const { part, change } = make();
    const other = box('other');
    show(part);
    say`One two three four.`;
    if (isInSight) say`One ${change}two three four.`;
    say`${() => show(other)}One two three four.`;
    if (!isInSight) say`One ${change}two three four.`;
    say`${() => show(part)}One two three four.`;
    say`One two three four.`;
  });
  return { film, last: film.frame(film.duration - 0.1) };
}

/** A part in a column of its own, and what is done with it. */
const CHANGES = {
  'a swap': () => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
    const inner = row(a, b);
    return { part: col(inner, box('d')), change: () => inner.swap(a, c) };
  },
  'a swap and back': () => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
    const inner = row(a, b, c);
    const fresh = box('e');
    const change = () => {
      inner.swap(a, fresh);
      inner.swap(fresh, a);
    };
    return { part: col(inner, box('d')), change };
  },
  'remove and add': () => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
    const inner = row(a, b);
    const change = () => {
      inner.remove(a);
      inner.add(c);
    };
    return { part: col(inner, box('d')), change };
  },
  'a list that gives its first and gets another': () => {
    const queue = list(['x', 'y', 'z']);
    const change = () => {
      queue.shift();
      queue.push('w');
    };
    return { part: queue, change };
  },
  'a list that gives its last': () => {
    const stack = list(['x', 'y', 'z']);
    return { part: stack, change: () => stack.pop() };
  },
  'a list that keeps one': () => {
    const names = list(['x', 'y', 'z']);
    return { part: names, change: () => names.keep('y') };
  },
  'cells of which some are kept': () => {
    const squares = cells(6);
    return { part: squares, change: () => squares.keep(3) };
  },
  'a cell in another colour': () => {
    const squares = cells(4);
    return { part: squares, change: () => squares.at(1).as('bad') };
  },
};

for (const [name, make] of Object.entries(CHANGES))
  test(`out of sight: ${name} leads to the same picture as in sight`, () => {
    const inSight = changedAndShownAgain(make, true);
    const outOfSight = changedAndShownAgain(make, false);

    same(outOfSight.last, inSight.last);
    ok(!problemsOf(outOfSight.film).some((text) => /overlap|lie on each other/.test(text)));
  });

test('out of sight: what was swapped out is not drawn while its picture comes again, and can come back later', () => {
  let one;
  let last;
  const film = build(() => {
    one = box('one');
    last = box('last');
    const inner = row(one, box('two'));
    const whole = col(inner, box('three'));
    show(whole);
    say`One two three four.`;
    say`${() => show(box('other'))}One two three four.`;
    say`One ${() => inner.swap(one, last)}two three four.`;
    say`${() => show(whole)}One two three four.`;
    say`One two ${() => inner.swap(last, one)}three four five six.`;
  });

  const [other, , again, back] = film.cues.map((cue) => cue.from);
  for (const t of momentsBetween(other + 1, back - 0.1, 0.05))
    ok(placeAt(film, one, t).here < 0.01, `"one" is drawn at ${t.toFixed(2)} s`);
  ok(placeAt(film, last, back - 0.1).here > 0.99, `"last" did not come at ${again}`);
  ok(placeAt(film, one, film.duration).here > 0.99, '"one" did not come back');
});
