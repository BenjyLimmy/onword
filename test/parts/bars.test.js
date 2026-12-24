// The parts `bars` and `histogram`: heights, numbers, what falls into them, and their label.
import { test } from 'node:test';
import { bars, histogram, say, show, value } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { NAME_ROOM_PX } from '../../src/parts/bars/bar.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import {
  bottom,
  cueAt,
  momentsBetween,
  placeAt,
  propAt,
  right,
  textsAt,
  wordsAt,
} from '../support/probe.js';
import { expectAmong } from '../support/problems.js';
import { toldBy } from '../support/told.js';

const FRAME_MIDDLE_Y = 540;
const orderOf = (film, chart, t) =>
  ['rate', 'later', 'plain'].sort(
    (a, b) => placeAt(film, chart.at(a), t).x - placeAt(film, chart.at(b), t).x,
  );

const FILLER = 'and there is some time to look at it';

/** How high the bar is drawn, in px of the part. */
function heightAt(film, bar, t) {
  const place = placeAt(film, bar, t);
  const heights = inspect(film.frame(t))
    .filter((item) => item.kind === 'rect' && item.x0 >= place.x && item.x1 <= right(place) + 1)
    .map((item) => item.y1 - item.y0)
    .filter((height) => height > 1);
  return Math.max(0, ...heights) / place.k;
}

test('bars: the height is the amount, on one scale for the whole picture; the number follows the bar', () => {
  let chart;
  const film = build(() => {
    chart = bars({ disk: 10, network: 20, waiting: 0 }, { unit: 'ms' });
    show(chart);
    say`Now ${() => chart.at('waiting').to(40)}most of it is waiting ${FILLER}.`;
  });

  const height = (name, t) => heightAt(film, chart.at(name), t);
  near(height('network', 0.6) / height('disk', 0.6), 2, 0.02);
  near(height('disk', 0.6), height('disk', film.duration), 0.5, 'the scale changes:');
  near(height('waiting', film.duration) / height('network', film.duration), 2, 0.02);

  const words = wordsAt(film, film.duration);
  ok(words.join(' ').includes('40'), `no 40 in ${words.join('|')}`);
  same(problemsOf(film), []);
});

/** The number over a bar at second t with how much of it is seen, or nothing. */
const numberOver = (film, bar, t) => {
  const place = placeAt(film, bar, t);
  const isOver = ({ text, x0, x1 }) => /\d/.test(text) && x0 >= place.x && x1 <= right(place);
  return textsAt(film, t).find(isOver);
};

test('bars: an amount of 0 has its number on the line and no bar', () => {
  let chart;
  const film = build(() => {
    const level = value(0);
    chart = bars({ before: 906, after: 0, live: () => level.now, falling: 12 }, { unit: 'ms' });
    show(chart);
    say`Now ${() => chart.at('falling').to(0)}there are none of them left ${FILLER}.`;
  });

  const { duration } = film;
  const other = numberOver(film, chart.at('before'), duration);
  for (const [name, t] of [
    ['after', 0],
    ['after', duration],
    ['live', duration],
    ['falling', duration],
  ]) {
    const { text, size, alpha, y1 } = numberOver(film, chart.at(name), t) ?? {};
    same([text, size, alpha], ['0 ms', other.size, 1], name);
    const place = placeAt(film, chart.at(name), t);
    const line = bottom(place) - NAME_ROOM_PX * place.k;
    ok(y1 < line && line - y1 < size, `${name}: it does not stand on the line`);
    near(heightAt(film, chart.at(name), t), 0, 0.01, name);
  }
  same(problemsOf(film), []);
});

test('bars: null is no amount yet: the name stands alone, and the number comes in with the first amount', () => {
  let chart;
  const film = build(() => {
    chart = bars({ disk: 10, first: null, none: null, gone: 7 }, { unit: 'ms' });
    show(chart);
    say`Now ${() => {
      chart.at('first').to(20);
      chart.at('none').to(0);
      chart.at('gone').to(null);
    }}all of it is known ${FILLER}.`;
  });

  const seen = (name, t) => numberOver(film, chart.at(name), t);
  const from = film.cues[0].t;
  for (const name of ['first', 'none']) {
    same(seen(name, from - 0.1), undefined, name);
    const { alpha } = seen(name, from + 0.2);
    ok(alpha > 0.1 && alpha < 0.9, `${name} is there at once: ${alpha}`);
  }
  same(seen('first', film.duration).text, '20 ms');
  same(seen('none', film.duration).text, '0 ms');
  same(seen('gone', film.duration), undefined);
  ok(wordsAt(film, 0).includes('none'), 'its name is not there');
  same(problemsOf(film), []);
});

test('bars: a value may be a function', () => {
  let chart;
  const film = build(() => {
    const level = value(1);
    chart = bars({ disk: () => level.now, net: 5 }, { max: 10 });
    show(chart);
    say`Now ${() => level.to(10)}one of them grows.`;
  });

  near(propAt(film, chart.at('disk'), 'value', film.duration), 10, 0.01);
  same(problemsOf(film), []);
});

test('bars: sort() and to() with other names keep the bars that are there', () => {
  let chart;
  let disk;
  const film = build(() => {
    chart = bars({ disk: 10, net: 5 }, { max: 10 });
    disk = chart.at('disk');
    show(chart);
    say`Now ${() => chart.sort()}in order. ${() => chart.to({ net: 2, disk: 3, more: 1 })}Other ones.`;
  });

  ok(chart.at('disk') === disk, 'another bar');
  const names = chart.kids.map((bar) => bar.tracks.name?.target()).filter(Boolean);
  same(names, ['net', 'disk', 'more']);
  same(problemsOf(film), []);
});

test('bars: a new bar may be an object, first, last or in between; a wrong option beside it is still told', () => {
  let chart;
  const film = build(() => {
    chart = bars({ a: 1 });
    show(chart);
    say`one ${() => chart.push({ c: 3 })}two ${() => chart.insert(1, { z: 2 }, { as: 'good' })}three ${() => chart.push({ d: 4 }, { colour: 'good' })}four.`;
  });

  same(
    chart.kids.map((bar) => [bar.now.name, bar.now.value]),
    [
      ['z', 2],
      ['a', 1],
      ['c', 3],
      ['d', 4],
    ],
  );
  same(chart.kids[0].now.as, 'green');
  same(toldBy(film), ['bars.push() has no option "colour"']);
});

test('bars: a bar without a colour of its own goes from the colour of the whole to the new one, never through ink', () => {
  let bar;
  const film = build(() => {
    const chart = bars([4], { as: 'good' });
    bar = chart.at(1);
    show(chart);
    say`one ${() => bar.as('bad')}two three.`;
  });

  const halfWay = film.cues[0].t + 0.15;
  const [from, to] = film.at(halfWay, () => {
    film.frame(halfWay);
    return bar.s.barHue;
  });
  same([from, to], ['green', 'red']);
});

test('bars: the label stands close under the line, in one place all the time, and on no number', () => {
  const LABEL = 'the label';
  const OVERLAP_PX = 6;
  const cases = [
    { first: { a: 1 }, next: { b: 16 } },
    { first: [1], next: 16 },
  ];
  for (const { first, next } of cases) {
    const film = build(() => {
      const chart = bars(first, { label: LABEL, max: 16 });
      show(chart);
      say`one ${() => chart.push(next)}two three four five.`;
    });

    same(problemsOf(film), []);
    const top = (t) => textsAt(film, t).find((item) => item.text === LABEL).y0;
    const atFirst = top(0.2);
    for (const t of momentsBetween(0.2, film.duration, 0.1)) {
      near(top(t), atFirst, 0.01, 'the label');
      for (const { text, y1 } of textsAt(film, t))
        ok(text === LABEL || y1 < top(t) + OVERLAP_PX, `${text} lies on the label`);
    }

    const lines = inspect(film.frame(0.2)).filter(
      (item) => item.kind === 'line' || item.kind === 'path',
    );
    ok(atFirst > FRAME_MIDDLE_Y && lines.length, 'it is not under the bars');
  }
});

test('bars: a bar may be made of several amounts, which lie on each other, grow, and are marked by their names', () => {
  let chart;
  const film = build(() => {
    const year = value(0);
    chart = bars({
      rate: { interest: 900, repaid: 300 },
      later: { interest: () => 900 - 80 * year.now, repaid: () => 300 + 80 * year.now },
      plain: 600,
    });
    show(chart);
    say`One ${() => chart.at('rate', 'interest').mark()}two three.`;
    say`One ${() => {
      chart.at('rate').to({ interest: 100, repaid: 500 });
      year.to(10);
    }}two three four five six.`;
    say`One ${() => chart.sort((a, b) => b - a)}two three four five six.`;
  });
  same(problemsOf(film), []);

  const heightsAt = (t, name) =>
    ['interest', 'repaid']
      .map((share) => placeAt(film, chart.at(name, share), t))
      .map(({ h }) => h);
  const [interest, repaid] = heightsAt(0.1, 'rate');
  near(interest / repaid, 3, 0.05);
  const [interestThen, repaidThen] = heightsAt(film.duration, 'rate');
  near(repaidThen / interestThen, 5, 0.05);
  const [low, high] = heightsAt(film.duration, 'later');
  near(high / low, 11, 0.2);

  const [foot, top] = ['interest', 'repaid'].map((share) =>
    placeAt(film, chart.at('rate', share), 0.1),
  );
  near(bottom(top), foot.y, 0.5, 'the second lies on the first:');
  ok(wordsAt(film, 0.1).filter((word) => word === '1,200').length === 2, 'the number is their sum');
  same(orderOf(film, chart, 0.1), ['rate', 'later', 'plain']);
  same(orderOf(film, chart, film.duration), ['later', 'rate', 'plain']);
});

test('bars: one number for a bar of several amounts is told, with what to write', () => {
  const film = build(() => {
    const chart = bars({ rate: { interest: 900, repaid: 300 } });
    show(chart);
    say`One ${() => chart.at('rate').to(5)}two three.`;
  });
  expectAmong(toldBy(film), /made of interest and repaid, and got 5/);
});

test('histogram: ninety-nine and one fall while the words are said, land in their step, and are counted', () => {
  let answers;
  let late;
  const film = build(() => {
    answers = histogram({ from: 0, to: 1000, unit: 'ms', counts: true });
    show(answers);
    const dropLate = () => {
      late = answers.drop(1000).as('bad');
    };
    say`Now ${() => answers.drop(10, 99)}almost all of them are quick ${FILLER}. ${dropLate}One is late. ${() => answers.span(700, 1000, 'the tail')}This is the tail.`;
  });

  const setOut = cueAt(film, 0, 'almost');
  const lateSetsOut = film.cues[1].t;
  const countAt = (t) => propAt(film, answers.at(10), 'n', t);
  near(countAt(setOut + 0.5), 0, 0.01, 'counted before the first one lands:');
  const halfWay = countAt(setOut + 1.8);
  ok(halfWay > 10 && halfWay < 90, `half way: ${halfWay}`);
  near(countAt(lateSetsOut + 0.6), 99, 0.01);
  same(
    propAt(film, late, 'as', lateSetsOut + 0.05),
    film.colours.bad,
    'what falls has its colour from the start:',
  );

  const words = wordsAt(film, film.duration);
  ok(
    ['99', '1', 'the tail'].every((word) => words.includes(word)),
    `only ${words.join('|')}`,
  );
  same(problemsOf(film), []);
});

test('histogram: a list of numbers lands in the right steps; one outside of the line is told', () => {
  let chart;
  const film = build(() => {
    chart = histogram({ from: 0, to: 100, step: 10, data: [5] });
    show(chart);
    say`Now ${() => chart.drop([1, 1, 2, 55, 99, 100])}they fall ${FILLER}. ${() => chart.drop(300)}Not this one.`;
  });

  same(
    chart.kids.map((step) => step.tracks.n.target()),
    [4, 0, 0, 0, 0, 1, 0, 0, 0, 2],
  );
  ok(problemsOf(film).join().includes('300'), 'nothing about 300');
});

test('histogram: its label stands under the line too, below the numbers of the scale', () => {
  const LABEL = 'answers from one server';
  const OVERLAP_PX = 2;
  const film = build(() => {
    const data = [20, 20, 30, 980];
    show(histogram({ from: 0, to: 1000, unit: 'ms', step: 50, counts: true, data, label: LABEL }));
    say`one two three.`;
  });

  same(problemsOf(film), []);
  const texts = textsAt(film, 1);
  const label = texts.find((item) => item.text === LABEL);
  for (const other of texts.filter((item) => item !== label))
    ok(
      label.y0 >= other.y1 - OVERLAP_PX,
      `"${other.text}" ends at ${other.y1.toFixed()}, the label begins at ${label.y0.toFixed()}`,
    );
});
