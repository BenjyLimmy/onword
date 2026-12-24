// How row, col and grid line things up.
import { test } from 'node:test';
import {
  add,
  box,
  brace,
  cells,
  col,
  custom,
  grid,
  link,
  over,
  row,
  say,
  show,
  text,
} from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { bottom, middleX, middleY, placeAt, right } from '../support/probe.js';

/** A film of one picture, which is made by this function. */
const filmOf = (make) =>
  build(() => {
    show(make());
    say`One two three.`;
  });

const problemsWithRepair = (make) =>
  filmOf(make).problems.map((problem) => `${problem.what}; ${problem.fix}`);

test('grid: the things in one line are level, those in one column stand under each other', () => {
  let boxes;
  const film = filmOf(() => {
    boxes = ['a', 'b', 'c', 'd', 'e', 'f'].map((name) => box(name));
    return grid(3, ...boxes, { gap: 'near' });
  });

  const [first, second, third, underFirst] = boxes.map((one) => placeAt(film, one, 0));
  near(first.y, third.y, 0.01);
  near(first.x, underFirst.x, 0.01);
  near(second.x - right(first), 24 * first.k, 0.01, "a gap of 'near'");
  same(problemsOf(film), []);
});

test('over: what lies on top stands in the middle', () => {
  let pile;
  let words;
  const film = filmOf(() => {
    words = text('on top');
    pile = over(custom({ w: 300, h: 200, draw() {} }), words);
    return pile;
  });

  near(middleX(placeAt(film, words, 0)), middleX(placeAt(film, pile, 0)), 0.01);
  same(problemsOf(film), []);
});

test('row: things of two columns stand level by themselves only where that makes nothing longer; lined: true asks for it, false forbids it', () => {
  const columns = (options, size = 'l') => {
    let left;
    let beside;
    let cards;
    const film = filmOf(() => {
      left = col(box('one', { icon: 'cube', size }), box('two', { size: 's' }));
      beside = col(box('three', { size: 's' }), box('four', { icon: 'cube', size }));
      cards = row(left, beside, options);
      return cards;
    });
    same(problemsOf(film), []);

    const heightOf = (thing) => middleY(placeAt(film, thing, 1));
    const offLevel = [0, 1].map((i) => Math.abs(heightOf(left.kids[i]) - heightOf(beside.kids[i])));
    return { off: Math.max(...offLevel), high: placeAt(film, cards, 1).h };
  };

  const [byItself, lined, free] = [{}, { lined: true }, { lined: false }].map((options) =>
    columns(options),
  );
  ok(
    byItself.off > 20 && byItself.high === free.high,
    `without a word they stand ${byItself.off} px apart, ${byItself.high} px high`,
  );
  near(lined.off, 0, 0.1);
  ok(lined.high > byItself.high + 40, 'asked for, it may make the picture higher');
  near(columns({}, 's').off, 0, 0.1, 'where it costs nothing:');
});

test('col: a shorter frame fills the width of the longer one, unless lined: false forbids it', () => {
  const lackingWidth = (options) => {
    let short;
    let long;
    const film = filmOf(() => {
      short = row(box('one'), box('two'), { label: 'a' });
      long = row(box('a longer name'), box('and one more'), { label: 'b' });
      return col(short, long, options);
    });
    return placeAt(film, long, 1).w - placeAt(film, short, 1).w;
  };

  near(lackingWidth({}), 0, 0.1);
  ok(lackingWidth({ lined: false }) > 40, 'it is as wide all the same');
});

test('layouts: an option that a layout does not have, or a value it does not know, is refused with a sentence', () => {
  same(
    problemsWithRepair(() => col(box('a'), box('b'), { gap: 'far' })),
    ["col() has no gap 'far'; write gap: 'normal', 'near', 'none'"],
  );
  same(
    problemsWithRepair(() => row(box('a'), box('b'), { align: 'top' })),
    ["row() has no align 'top'; write align: 'center', 'start', 'end'"],
  );

  const [ofGrid] = problemsWithRepair(() => grid(2, box('a'), box('b'), { align: 'start' }));
  ok(/^grid\(\) has no option "align"/.test(ofGrid), ofGrid);
  const [ofOver] = problemsWithRepair(() => over(box('a'), box('b'), { gap: 'near' }));
  ok(/^over\(\) has no option "gap"/.test(ofOver), ofOver);

  const allKnown = () =>
    row(
      col(box('a'), box('b'), { gap: 'none', align: 'end' }),
      grid(2, box('c'), box('d'), { gap: 'near' }),
      { lined: false },
    );
  same(problemsWithRepair(allKnown), []);
});

test('row: align works where its columns stand level: the beginnings of the two that stand beside each other are level', () => {
  const top = (place) => place.y;
  for (const [align, edge] of [
    ['start', top],
    ['end', bottom],
  ]) {
    let heap;
    let small;
    const film = filmOf(() => {
      heap = cells(12, { columns: 3 });
      small = box('small', { size: 's' });
      return row(col(text('A'), heap), col(text('B'), small), { lined: true, align });
    });

    near(edge(placeAt(film, heap, 1)), edge(placeAt(film, small, 1)), 1, align);
    same(problemsOf(film), []);
  }
});

test('row: the room kept for a brace that comes later moves nothing off the line of its neighbours', () => {
  let braced;
  let neighbour;
  const film = build(() => {
    braced = cells(3);
    neighbour = cells(3);
    show(row(col(text('one'), braced, text('uno')), col(text('two'), neighbour, text('due'))));
    say`One ${() => add(brace(braced.at([1, 3]), 'three of them'))}two three four.`;
  });

  near(placeAt(film, braced, 1).y, placeAt(film, neighbour, 1).y, 1, 'top of the two heaps');
});

test('col: a text that comes later into a place it shares stands where align puts it', () => {
  let first;
  let second;
  const film = build(() => {
    first = text('a rather long line of words');
    second = text('short');
    const column = col(box('head of this list'), first, { align: 'start' });
    show(column);
    say`One ${() => column.swap(first, second)}two three four.`;
  });

  near(
    placeAt(film, second, film.duration - 0.1).x,
    placeAt(film, first, 1).x,
    1.5,
    'the left edge',
  );
});

const threeNodes = () =>
  ['a', 'b', 'c'].map((name) => row(box(name, { size: 's' }), { label: `node ${name}` }));

test('row: columns of other kinds are not lined up at the price of room, or against gap none', () => {
  const besideNodes = (gap) => {
    let wanted;
    let sign;
    const film = filmOf(() => {
      wanted = text('wanted');
      sign = box('3 ≠ 0', { icon: 'cube', size: 'l' });
      return row(col(wanted, sign, row(cells(3, { size: 's' })), { gap }), col(...threeNodes()));
    });
    return {
      scale: film.scales[0].k,
      gapPx: placeAt(film, sign, 1).y - bottom(placeAt(film, wanted, 1)),
    };
  };

  const { scale, gapPx } = besideNodes('normal');
  ok(scale >= 1, `the picture is drawn at ${scale}`);
  ok(gapPx < 120, `the parts of the column are ${Math.round(gapPx)} px apart`);

  const { gapPx: noGapPx } = besideNodes('none');
  ok(noGapPx < 20, `the parts of a column without gaps are ${Math.round(noGapPx)} px apart`);
});

test('row: columns of the same kinds are lined up', () => {
  let left;
  let beside;
  const film = filmOf(() => {
    [left, beside] = [threeNodes(), threeNodes()];
    return row(col(...left), col(...beside));
  });

  for (const [i, node] of left.entries())
    near(placeAt(film, node, 1).y, placeAt(film, beside[i], 1).y, 1);
});

test('col: rows in a column line up when asked: what stands in the same place has the same middle', () => {
  let service;
  let pod;
  let serviceBelow;
  let podBelow;
  const film = build(() => {
    service = box('Service');
    pod = box('pod with a long name');
    serviceBelow = box('Service of orders');
    podBelow = box('pod');
    const rows = col(row(service, pod), row(serviceBelow, podBelow), { lined: true });
    show(rows, link(service, pod), link(serviceBelow, podBelow));
    say`One two.`;
  });

  near(middleX(placeAt(film, pod, 0)), middleX(placeAt(film, podBelow, 0)), 0.6);
  near(middleX(placeAt(film, service, 0)), middleX(placeAt(film, serviceBelow, 0)), 0.6);
});
