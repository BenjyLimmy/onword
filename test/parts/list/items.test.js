// What stands in a list after each of its verbs, where, and in which colour.
import { test } from 'node:test';
import { add, bars, box, cells, focus, link, list, row, say, show, value } from 'onword';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { FILLER, orderDown } from '../../support/lists.js';
import {
  bottom,
  clearWordsAt,
  drawnFor,
  middleX,
  momentsBetween,
  placeAt,
  propAt,
  right,
  textsAt,
  wordsAt,
} from '../../support/probe.js';
import { expectAmong } from '../../support/problems.js';
import { toldBy } from '../../support/told.js';

const textsOf = (items) => items.kids.map((item) => item.text);

test('list: to() keeps what is in both, moves it, changes the rest in place; two changes in one cue both count', () => {
  let items;
  let before;
  const film = build(() => {
    items = list(['a', 'b', 'c']);
    before = [...items.kids];
    show(items);
    say`Now ${() => {
      items.to(['c', 'a', 'x']);
      items.push('y');
    }}all of it is another one ${FILLER}.`;
  });

  const [a, , c] = before;
  ok(items.kids[0] === c && items.kids[1] === a, 'c and a are not the same pieces');
  same(textsOf(items), ['c', 'a', 'x', 'y']);
  same(orderDown(film, film.duration, ['a', 'b', 'c', 'x', 'y']), ['c', 'a', 'x', 'y']);
});

test('list: to() colours only what is new', () => {
  let items;
  const film = build(() => {
    items = list([1, 2]);
    show(items);
    say`One ${() => items.to([1, 2, 3], { as: 'good' })}two three four.`;
  });
  same(problemsOf(film), []);
  same(
    items.kids.map((item) => item.now.as ?? null),
    [null, null, 'green'],
  );
});

test('list: a pushed word comes in its colour, never plain first', () => {
  let items;
  const film = build(() => {
    items = list(['a'], { across: true, capacity: 3 });
    show(items);
    say`one ${() => items.push('b', { as: 'good' })}two three`;
  });
  same(problemsOf(film), []);

  const pushed = items.at(2);
  const atTheEnd = propAt(film, pushed, 'as', film.duration);
  for (const t of momentsBetween(pushed.home.t, film.duration, 0.05))
    same(propAt(film, pushed, 'as', t), atTheEnd, `at ${t}`);
});

test('list: put(5) stands at place 5, the places before it wait and are filled later', () => {
  const film = build(() => {
    const items = list([1, 2], { across: true, capacity: 6 });
    show(items);
    say`One ${() => items.put(5)}two three four. Five ${() => items.at(3).as('bad')}six seven. Eight ${() => items.put(3)}nine ten eleven.`;
  });
  same(problemsOf(film), []);

  const [afterFive, , afterThree] = film.cues.map((cue) => cue.settled + 0.05);
  const numberAt = (t, digit) => textsAt(film, t).find((item) => item.text === digit);
  const one = numberAt(afterFive, '1').x0;
  const step = numberAt(afterFive, '2').x0 - one;
  const five = numberAt(afterFive, '5').x0;
  ok(Math.abs(five - one - 4 * step) < 6, 'five is not at place 5');
  ok(!numberAt(afterFive, '3'), 'three is there before it is put');
  const three = numberAt(Math.min(afterThree, film.duration), '3').x0;
  ok(Math.abs(three - one - 2 * step) < 6, 'three does not land in its place');
});

test('list: a place that is taken or beyond the capacity is told, null is a place that waits', () => {
  const film = build(() => {
    const items = list([1, null, 3], { across: true, capacity: 3 });
    show(items);
    say`One ${() => items.put(3)}two.`;
    say`One ${() => items.put(9)}two.`;
  });
  const isAboutPlaces = (what) => !/never shown/.test(what);
  same(problemsOf(film).filter(isAboutPlaces), [
    "place 3 of list is taken by '3'",
    'list has room for 3, and place 9 is asked for',
  ]);
});

test('list, cells, bars: keep() lets the others go, and what is left stands in the middle', () => {
  const makers = {
    list: () => list(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], { across: true }),
    cells: () => cells(8),
    bars: () => bars({ a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8 }),
  };
  for (const [name, make] of Object.entries(makers)) {
    let many;
    let sixth;
    const film = build(() => {
      many = make();
      show(many);
      sixth = many.at(6);
      say`one ${() => many.keep([5, 8])}two three ${() => many.keep([2, 2])}four five six.`;
    });
    same(problemsOf(film), [], name);
    same(many.kids.length, 1);
    same(many.kids[0] === sixth, true, name);
    near(middleX(placeAt(film, sixth, film.duration)), 960, 1, `${name}: in the middle`);
    const words = clearWordsAt(film, film.duration);
    ok(words.length <= 2, `${name}: ${words}`);
  }
});

test('list: keep() of what is not there is told', () => {
  const film = build(() => {
    const items = list(['a', 'b']);
    show(items);
    say`one ${() => {
      items.keep([2, 5]);
      items.keep();
      items.keep('z');
    }}two`;
  });
  for (const what of [/has nothing from 2 to 5/, /of nothing/, /no piece 'z'/])
    expectAmong(toldBy(film), what);
});

test('list: words that follow a value, a gap, and no index after it', () => {
  const film = build(() => {
    const level = value(1);
    const jobs = [() => `job ${Math.round(level.now)}`, '...', 'last'];
    show(list(jobs, { index: 0, across: true }));
    say`Now ${() => level.to(9)}it counts and grows ${FILLER}.`;
  });
  const [before, after] = [0.6, film.duration].map((t) => wordsAt(film, t));
  ok(before.includes('job 1') && after.includes('job 9'), 'the words do not follow');
  same(
    before.filter((word) => /^[0-2]$/.test(word)),
    ['0'],
    'after a gap nobody knows the index:',
  );
  ok(!before.includes('...'), 'the gap is written, not drawn');
  same(problemsOf(film), []);
});

test('list: a stack grows up', () => {
  const film = build(() => {
    const stack = list(['one'], { up: true, capacity: 3 });
    show(stack);
    say`Now ${() => stack.push('two')}it grows ${FILLER}.`;
  });
  same(orderDown(film, film.duration, ['one', 'two']), ['two', 'one']);
  same(problemsOf(film), []);
});

test('list: what is too long for the frame goes on in a next line', () => {
  const names = Array.from({ length: 24 }, (_, i) => `name ${i + 1}`);
  let items;
  const film = build(() => {
    const acrossFrame = list(names, { across: true });
    items = [...acrossFrame.kids];
    show(acrossFrame);
    say`one ${() => acrossFrame.keep([13, 24])}two three four.`;
    show(list(names.slice(0, 15)));
    say`one`;
  });
  same(problemsOf(film), []);

  const places = items.map((item) => placeAt(film, item, 0.2));
  for (const place of places)
    ok(place.x > 60 && right(place) < 1860, `out of the frame at ${place.x}`);
  ok(places.at(-1).y > places[0].y + 50, 'the last is not in a next line');
  for (const item of textsAt(film, 0.2)) ok(item.size > 35, `${item.text} is ${item.size} px`);
});

test('list: an author may say how long a line is', () => {
  let items;
  const film = build(() => {
    items = list(['a', 'b', 'c', 'd', 'e', 'f'], { across: true, columns: 3 });
    show(items);
    say`one`;
  });
  same(problemsOf(film), []);
  const [first, , third, fourth] = items.kids.map((item) => placeAt(film, item, film.duration));
  near(third.y, first.y);
  near(fourth.x, first.x);
  ok(fourth.y > first.y + 50, 'the fourth is not in a next line');
});

test('list: changed before it is shown it is simply so; shown again it is as it was left; reset is the first state', () => {
  let items;
  const film = build(() => {
    items = list(['a', 'b']);
    items.push('c');
    items.at('a').as('good');
    show(items);
    say`Now ${() => {
      items.pop();
      items.at('b').as('bad');
    }}it changes a little ${FILLER}. ${() => show(box('b'))}Then something else is here. ${() => show(items)}Then it comes back to us. ${() => items.reset()}And it starts over again now.`;
  });

  const orderAt = (t) => orderDown(film, t, ['a', 'b', 'c']);
  const shownAgain = film.cues[3].t - 0.05;
  same(orderAt(0.6), ['a', 'b', 'c'], 'at first:');
  same(orderAt(shownAgain), ['a', 'b'], 'shown again:');
  same(propAt(film, items.at('b'), 'as', shownAgain) !== null, true);
  same(orderAt(film.duration), ['a', 'b', 'c'], 'after reset:');
  same(propAt(film, items.at('b'), 'as', film.duration) ?? null, null);
});

test('list: held, focused, and linked to by an item', () => {
  let server;
  let held;
  const film = build(() => {
    const items = list(['a', 'b', 'c']);
    server = box('server');
    held = list(['x']);
    show(row(items, server));
    say`Now ${() => add(link(items.at('b'), server))}the second item points at the server. ${() => server.hold(held)}It holds a list. ${() => focus(items.at('b'))}Look at this one. ${() => {
      focus();
      items.push('d');
    }}Then one more comes ${FILLER}.`;
  });
  same(problemsOf(film), []);
  const [owner, own] = [server, held].map((part) => placeAt(film, part, film.duration - 0.05));
  ok(own.x > owner.x - 60 && own.x < right(owner) + 60, 'the held list is somewhere else');
});

test('list: what it cannot do it says in the words of the author, and the film goes on', () => {
  const film = build(() => {
    const items = list(['a', 'b'], { capacity: 2 });
    show(items);
    say`Now ${() => {
      items.at('z').as('good');
      items.insert(9, 'q');
      items.push('c');
      items.to(3);
      list([]).pop();
    }}this is all wrong ${FILLER}.`;
  });
  const problems = problemsOf(film);
  for (const what of [
    /no piece 'z'/,
    /no place 9/,
    /room for 2 and gets 3/,
    /\.to\(\) was given/,
    /is empty here/,
  ])
    expectAmong(problems, what);
});

test('list: an option that push() does not know is told', () => {
  const film = build(() => {
    const items = list(['a']);
    show(items);
    say`one ${() => items.push('b', { colour: 'good' })}two`;
  });
  expectAmong(toldBy(film), /colour/);
});

test('list: lists beside each other begin at one height, also the one that will grow, and stacks end at one', () => {
  const placesOf = (options, end) => {
    let lists;
    const film = build(() => {
      lists = [['3', '5'], ['7', '8'], ['2']].map((items) => list(items, { index: 1, ...options }));
      show(row(...lists));
      say`One two ${() => lists[1].push('9')}three four.`;
    });
    return [0.1, film.duration].map((t) => lists.map((one) => end(placeAt(film, one.at(1), t))));
  };

  for (const now of placesOf({}, (place) => place.y)) {
    near(now[1], now[0], 0.5);
    near(now[2], now[0], 0.5);
  }
  for (const now of placesOf({ up: true }, bottom)) {
    near(now[1], now[0], 0.5);
    near(now[2], now[0], 0.5);
  }
});

test('list: a coloured item has the full colour in an upright list as in one across', () => {
  const fillsOf = (options) => {
    let items;
    const film = build(
      () => {
        items = list(['a', 'b'], options);
        items.at(1).as('good');
        show(items);
        say`one two three`;
      },
      { colours: { good: 'green' } },
    );
    return drawnFor(film, items.at(1), film.duration)
      .map(({ kind, fill }) => `${kind} ${fill}`)
      .sort();
  };
  same(fillsOf({}), fillsOf({ across: true }));
  ok(fillsOf({}).includes('rect green'), fillsOf({}).join(', '));
});
