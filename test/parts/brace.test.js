// The part `brace`: how wide it is, on which side it stands, and what it follows.
import { test } from 'node:test';
import {
  add,
  box,
  brace,
  cells,
  col,
  formula,
  link,
  list,
  remove,
  row,
  say,
  sequence,
  shapes,
  show,
  text,
  value,
} from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { facesAt } from '../support/faces.js';
import {
  bottom,
  clearWordsAt,
  momentsBetween,
  placeAt,
  right,
  sameBackwards,
  textsAt,
} from '../support/probe.js';
import { toldBy } from '../support/told.js';

const FILM_FRAME_S = 1 / 30;

/** From where to where the arms of a brace reach, along x or, for one at the side, along y. */
function armsAt(film, bracket, t, axis = 'x') {
  const place = placeAt(film, bracket, t);
  return film.at(t, () => {
    film.place(bracket);
    const { a, b } = bracket.geometry;
    return [place[axis] + a * place.k, place[axis] + b * place.k];
  });
}

const presenceAt = (film, thing, t) => placeAt(film, thing, t).here;

test('brace: as wide as the thing, under it, with room for its words', () => {
  const MOST_BELOW_PX = 40;
  let thing;
  let bracket;
  const film = build(() => {
    thing = box('a thing');
    bracket = brace(thing, 'words');
    show(thing);
    say`one ${() => add(bracket)}two three four`;
  });

  const place = placeAt(film, thing, film.duration);
  const [from, to] = armsAt(film, bracket, film.duration);
  near(from, place.x, 1);
  near(to, right(place), 1);
  const below = placeAt(film, bracket, film.duration).y - bottom(place);
  ok(below > 0 && below < MOST_BELOW_PX, `it is not right below: ${below}`);
  same(placeAt(film, thing, 0.1), place, 'the thing stays');
  near(presenceAt(film, bracket, 0.2), 0);
  same(problemsOf(film), []);
  sameBackwards(film);
});

test('brace: on every side, and it goes with the thing', () => {
  for (const side of ['top', 'left', 'right', 'bottom']) {
    let thing;
    let bracket;
    const film = build(() => {
      thing = box('a');
      bracket = brace(thing, 'words', { side });
      show(row(thing, box('other')), bracket);
      say`one ${() => remove(thing)}two three`;
    });

    const place = placeAt(film, thing, 0.2);
    const beside = placeAt(film, bracket, 0.2);
    const isClear = {
      top: bottom(beside) <= place.y,
      bottom: beside.y >= bottom(place),
      left: right(beside) <= place.x,
      right: beside.x >= right(place),
    };
    ok(isClear[side], `not at its ${side}`);
    near(presenceAt(film, bracket, film.duration), 0);
    same(problemsOf(film), []);
  }
});

test('brace: over pieces, and slides to others', () => {
  const JUMP_PX = 60;
  let items;
  let bracket;
  const film = build(() => {
    items = list(['a', 'b', 'c', 'd', 'e', 'f'], { across: true });
    bracket = brace(items.at([1, 2]), 'first');
    show(items, bracket);
    const slide = () => {
      bracket.over(items.at([4, 6]));
      bracket.to('the rest');
    };
    say`one ${slide}two three four five`;
  });

  const isOver = (first, last, t) => {
    const [from, to] = armsAt(film, bracket, t);
    near(from, placeAt(film, items.at(first), t).x, 1.5);
    near(to, right(placeAt(film, items.at(last), t)), 1.5);
    const listEnds = bottom(placeAt(film, items, t));
    ok(placeAt(film, bracket, t).y > listEnds - 2, 'it is not clear of the whole list');
  };
  isOver(1, 2, 0.1);
  isOver(4, 6, film.duration);

  let [before] = armsAt(film, bracket, 0.2);
  for (const t of momentsBetween(0.2, film.duration)) {
    const [now] = armsAt(film, bracket, t);
    ok(Math.abs(now - before) < JUMP_PX, `jumps at ${t}`);
    before = now;
  }
  same(problemsOf(film), []);
  sameBackwards(film);
});

test('brace: follows pieces that move and leave', () => {
  let items;
  let bracket;
  const film = build(() => {
    items = list(['a', 'b', 'c', 'd']);
    bracket = brace(items.at([2, 4]), 'wait', { side: 'right' });
    show(items, bracket);
    say`one ${() => items.shift()}two three four ${() => items.pop()}five six seven`;
  });

  const [a, b, c, d] = [...items.ever];
  const cases = [
    { t: 0.1, last: d },
    { t: film.cues[1].t - 0.05, last: d },
    { t: film.duration, last: c },
  ];
  for (const { t, last } of cases) {
    const [top, foot] = armsAt(film, bracket, t, 'y');
    near(top, placeAt(film, b, t).y, 2, `top at ${t}`);
    near(foot, bottom(placeAt(film, last, t)), 2, `foot at ${t}`);
    ok(placeAt(film, a, t), 'the item that left has no place');
  }
  same(problemsOf(film), []);
});

test('brace: goes out with the things it is over when a new picture comes', () => {
  let bracket;
  let cards;
  const film = build(() => {
    cards = row(box('one'), box('two'), box('three'));
    bracket = brace(cards, 'copies');
    show(cards, bracket);
    const next = list(['mail', 'invoice', 'report'], { label: 'waiting' });
    say`one two ${() => show(next)}three four five six`;
  });

  same(problemsOf(film), []);
  const { w: width } = placeAt(film, bracket, 0.3);
  for (const t of momentsBetween(film.pictures[1].t, film.duration, 0.02)) {
    const now = placeAt(film, bracket, t);
    const cardsHere = Math.max(...cards.kids.map((card) => presenceAt(film, card, t)));
    if (cardsHere < 0.05)
      ok(now.here < 0.3, `alone at ${t.toFixed(2)} s, ${now.here.toFixed(2)} of it`);
    ok(now.here < 0.1 || now.w < width + 1, `wider at ${t.toFixed(2)} s`);
  }
});

test('brace: over several parts of a row it belongs to the row', () => {
  let a;
  let b;
  let cards;
  let bracket;
  const film = build(() => {
    [a, b] = [box('a'), box('b')];
    cards = row(a, b, box('c'));
    show(cards);
    bracket = brace(a, b, 'two');
    say`one ${() => add(bracket)}two three four`;
  });

  const [first, second] = [a, b].map((part) => placeAt(film, part, film.duration));
  const [from, to] = armsAt(film, bracket, film.duration);
  near(from, first.x, 1);
  near(to, right(second), 1);
  ok(placeAt(film, bracket, film.duration).y > bottom(first), 'it is not below them');
  ok(bracket.target === cards, 'it does not belong to the row');
  same(problemsOf(film), []);
});

test('brace: over a row it becomes as wide as the row with one that joins', () => {
  let cards;
  let bracket;
  const film = build(() => {
    cards = row(box('a'), box('b'));
    bracket = brace(cards, 'copies');
    show(cards, bracket);
    say`one ${() => cards.add(box('c'))}two three four five`;
  });

  const place = placeAt(film, cards, film.duration);
  const [from, to] = armsAt(film, bracket, film.duration);
  near(from, place.x, 1.5);
  near(to, right(place), 1.5);
  same(problemsOf(film), []);
});

test('brace: over a row that keeps room for one that comes soon it is as wide as what is there, and grows with it', () => {
  let cards;
  const film = build(() => {
    cards = row(box('one'), box('two'));
    const third = box('three');
    show(cards);
    say`one ${() => add(brace(cards, 'copies'))}two three four`;
    say`five ${() => cards.add(third)}six seven eight nine`;
  });

  const widthAt = (t) => {
    const { w, k } = film.at(t, () => film.extent(cards));
    return w * k;
  };
  const joins = film.cues[1].t;
  const widthOfTwo = widthAt(joins - 0.05);
  const { w: whole } = placeAt(film, cards, film.duration);
  near(widthAt(film.duration), whole, 0.5);
  ok(widthOfTwo < whole * 0.75, `${widthOfTwo} of ${whole}`);

  let before = widthOfTwo;
  for (const t of momentsBetween(joins, joins + 1.2, FILM_FRAME_S)) {
    const now = widthAt(t);
    ok(now >= before - 0.5 && now - before < whole * 0.12, `from ${before} to ${now} at ${t}`);
    before = now;
  }
});

test('brace: across two pictures there is one brace for one thing', () => {
  const film = build(() => {
    const items = list(['a', 'b', 'c'], { across: true });
    const bracket = brace(items, 'three');
    show(items, bracket);
    say`one two three`;
    say`four ${() => show(col(text('title'), items), bracket)}five six seven eight`;
  });

  for (const t of momentsBetween(film.cues[0].t - 0.2, film.duration, FILM_FRAME_S)) {
    const braces = textsAt(film, t).filter((item) => item.text === 'three');
    ok(braces.length <= 1, `two at ${t}`);
  }
});

test('brace: it comes after what it spans', () => {
  let items;
  let bracket;
  const film = build(() => {
    items = list(['a', 'b', 'c'], { across: true });
    bracket = brace(items, 'three');
    show(text('x'));
    say`one two`;
    say`four ${() => show(items, bracket)}five six seven eight`;
  });

  const comes = film.cues[0].t;
  for (const t of momentsBetween(comes, comes + 1.5, FILM_FRAME_S)) {
    const [braceHere, listHere] = [bracket, items].map((thing) => presenceAt(film, thing, t));
    ok(braceHere < 0.05 || listHere > 0.9, `at ${t}: brace ${braceHere}, list ${listHere}`);
  }
});

test('brace: a number or a letter alone looks like the term of a formula, words do not', () => {
  const facesBeside = (makeOther) => {
    const film = build(() => {
      const items = list(['a', 'b'], { across: true });
      const others = list(['c', 'd'], { across: true });
      show(col(items, others, makeOther()));
      add(brace(items, '4'), brace(others, 'four of them'));
      say`one two`;
    });
    const drawn = facesAt(film, 1);
    return ['4', 'four of them'].map((words) => drawn.find((item) => item.text === words)?.face);
  };

  same(
    facesBeside(() => formula('n + 1')),
    ['math', 'ui'],
    'beside a formula:',
  );
  same(
    facesBeside(() => text('x')),
    ['ui', 'ui'],
    'where there is no formula:',
  );
});

test('brace: it does not make the cells it stands under small', () => {
  const cellWidth = (addBrace) => {
    let heap;
    const film = build(() => {
      heap = cells(300);
      show(heap);
      addBrace(heap);
      say`One two three.`;
    });
    return placeAt(film, heap.at(1), 1).w;
  };

  const withBrace = cellWidth((heap) => add(brace(heap.at(1), heap.at(10), 'ten of them')));
  const without = cellWidth(() => {});
  ok(withBrace > 0.5 * without, `${withBrace} px, and ${without} without it`);
});

test('brace: what it cannot go over, and a side that is none, are told', () => {
  const film = build(() => {
    const thing = box('a');
    show(thing);
    brace('a', 'x');
    brace(thing, 'y', { side: 'under' });
    const bracket = brace(thing, 'z');
    add(bracket);
    bracket.over('q');
    say`one two`;
  });

  same(toldBy(film).slice(0, 3), [
    "brace() goes over parts, and got 'a'",
    'a brace has no side "under"',
    "a brace goes over parts, and got 'q'",
  ]);
});

test('brace: over a thing that is not in the picture it is told, and does not come', () => {
  const comesOver = (isShown) =>
    build(() => {
      const board = shapes();
      const [circle, square] = [board.circle(2), board.square(1, { at: [9, 0] })];
      const bracket = brace(circle, 'words');
      show(board, ...(isShown ? [circle] : []));
      say`One ${() => add(bracket)}two three four ${() => isShown && bracket.over(square)}five six.`;
    }).problems.map(({ what, fix }) => [what, fix]);

  same(comesOver(false), [
    ['brace "words" is shown while circle is not in the picture', 'show circle first'],
  ]);
  same(comesOver(true), [
    ['brace "words" is shown while rect is not in the picture', 'show rect first'],
  ]);
});

test('brace: over a line it says how the line gets its words', () => {
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    const line = link(a, b);
    show(row(a, b), line);
    say`One ${() => add(brace(line, 'words'))}two three four.`;
  });

  same(
    film.problems.map(({ what, fix }) => [what, fix]),
    [
      [
        'a brace goes over parts, and link from "a" to "b" is a line between them',
        "give the line its words: link(a, b, { label: 'words' })",
      ],
    ],
  );
});

test('brace: a remark of a sequence can have one', () => {
  let remark;
  let bracket;
  const film = build(() => {
    const [ann, bob] = [box('ann'), box('bob')];
    const talk = sequence([ann, bob]);
    show(talk);
    say`One ${() => {
      remark = talk.note(ann, 'cannot read it');
    }}two three four ${() => {
      bracket = brace(remark, 'words');
      add(bracket);
    }}five six seven.`;
  });

  ok(!film.broken, 'the film does not draw');
  const [from, to] = armsAt(film, bracket, film.duration);
  const place = placeAt(film, remark, film.duration);
  near(from, place.x, 1);
  near(to, right(place), 1);
});

test('brace: its words may follow a value, as a function, as the value itself, and by .to()', () => {
  const film = build(() => {
    const left = value(3);
    const heap = cells(9).fill(left);
    const said = brace(heap, () => `${Math.round(left.now)} left`);
    show(heap, said, brace(heap, left, { side: 'top' }), brace(heap, 9, { side: 'left' }));
    say`One ${() => left.to(7)}two three four five six.`;
    say`One ${() => said.to(() => `${9 - Math.round(left.now)} gone`)}two three four.`;
  });

  same(problemsOf(film), []);
  same(clearWordsAt(film, 0.1), ['3 left', '3', '9']);
  same(clearWordsAt(film, film.lines[1].start), ['7 left', '7', '9']);
  same(clearWordsAt(film, film.duration), ['2 gone', '7', '9']);
});
