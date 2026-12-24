// What goes on into the next picture keeps its place, its size and the scale where it can, and has
// its new state there.
import { test } from 'node:test';
import { box, col, list, number, row, say, show, text, value } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectUnmoved } from '../support/movement.js';
import { placeAt, propAt, wordsAt } from '../support/probe.js';
import { words } from '../support/words.js';

const expectToSetOutEarly = (film) =>
  ok(
    film.pictures[1].t < film.cues[0].at - 0.5,
    'the picture does not set out before its word, so this shows nothing',
  );

test('keep: what goes on into the next picture keeps place and size where there is room', () => {
  let a;
  let b;
  let c;
  const film = build(() => {
    a = box('a');
    b = box('b');
    c = box('c');
    show(row(a, b));
    say`One two three ${() => show(row(a, b, c))}four five six seven eight.`;
  });

  for (const thing of [a, b]) expectUnmoved(film, thing);
  ok(
    placeAt(film, c, film.duration).x > placeAt(film, b, film.duration).x + 100,
    'c is not beside b',
  );
});

test('keep: the next picture has the scale of the one before where it is only a little larger, and its own where nothing keeps its place for it', () => {
  const card = (name) => box(name, { icon: 'gear' });
  const scalesWith = (nextPicture) => {
    const film = build(() => {
      const cards = ['a', 'b', 'c'].map(card);
      show(col(...cards, text('and one line')));
      say`One two three ${() => show(nextPicture(cards))}four five six seven.`;
    });
    return film.scales.map((scale) => scale.k);
  };

  same(
    scalesWith((cards) => col(...cards)),
    [0.9, 0.9],
  );
  same(
    scalesWith(() => row(card('x'), card('y'))),
    [0.9, 1.5],
  );
});

test('keep: a box that is made smaller in the function that shows the new picture has the room of its new size there', () => {
  let shrinks;
  let small;
  const film = build(() => {
    shrinks = box('5', { sub: 'by hand', size: 'l' });
    small = box('live: 5');
    show(row(box('you'), shrinks));
    say`${words(20)}. ${() => {
      shrinks.to('live: 5').set({ sub: null, size: 'm' });
      show(col(small, box('live: 5'), box('live: 5'), shrinks));
    }}Now one two three four five.`;
  });
  expectToSetOutEarly(film);

  const [own, wanted] = [shrinks, small].map((thing) => placeAt(film, thing, film.duration).h);
  near(own, wanted, 0.5, 'its height');
});

test('keep: a number, a value and an item changed in the function that shows the new picture have the new state in it from its start', () => {
  let count;
  let level;
  const film = build(() => {
    count = number(0, { unit: 'looks' });
    level = value(1);
    const twice = number(() => 2 * level.now);
    const items = list(['a', 'b']);
    show(row(count, twice, items));
    say`${words(20)}. ${() => {
      count.to(20);
      level.to(50);
      items.push('c');
      show(col(twice, count, items, box('new')));
    }}Now one two three four five six seven eight.`;
  });
  expectToSetOutEarly(film);

  const { t: setsOut } = film.pictures[1];
  const shown = setsOut + 0.45;
  same(propAt(film, count, 'value', setsOut - 0.02), 0);
  same(propAt(film, count, 'value', shown), 20);
  same(
    film.at(shown, () => level.now),
    50,
  );
  ok(wordsAt(film, shown + 0.8).includes('c'), 'c is not there');
});
