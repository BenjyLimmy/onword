// table: columns, sorting, walks, and rows that become cards.
import { test } from 'node:test';
import { list, number, row, say, show, table } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, everyProblem, problemsOf } from '../support/build.js';
import { FILLER, marksOn, orderDown } from '../support/lists.js';
import {
  clearWordsAt,
  cueAt,
  middleY,
  momentsBetween,
  placeAt,
  propAt,
  textsAt,
  wordsAt,
} from '../support/probe.js';
import { expectAmong } from '../support/problems.js';

const makePeople = () =>
  table(
    ['row', 'name', 'city'],
    [
      [1, 'mia', 'Oslo'],
      [2, 'cho', 'Lima'],
      [3, 'gus', 'Rome'],
      [4, 'ivy', 'Cairo'],
      [5, 'ada', 'Paris'],
      [6, 'ben', 'Delhi'],
    ],
    { label: 'users' },
  );

test('table: columns are as wide as their widest word ever, numbers stand right, and nothing shifts when a word changes', () => {
  const film = build(() => {
    const people = makePeople();
    show(people);
    say`Now ${() => people.at([1, 'city']).to('Copenhagen')}Mia moves to another town now.`;
  });

  const wordAt = (t, word) => textsAt(film, t).find((item) => item.text === word);
  near(wordAt(0.6, 'mia').x0, wordAt(film.duration, 'mia').x0, 0.5);
  near(wordAt(0.6, '1').x1, wordAt(0.6, '6').x1, 1, 'the right edge of the numbers:');
  const words = wordsAt(film, film.duration);
  ok(words.includes('Copenhagen') && !words.includes('Oslo'), 'the word does not change');
  same(problemsOf(film), []);
});

test('table: a copied column flies out of its words as cards, lands in order; the table keeps its words', () => {
  let people;
  let index;
  const film = build(() => {
    people = makePeople();
    show(people);
    say`Now ${() => {
      index = people.copy('name', 'row', { label: 'index' });
      show(row(index, people));
    }}the names and rows are copied out ${FILLER}. ${() => index.sort()}Then they sort themselves ${FILLER}.`;
  });
  same(index.kids[0].text, 'ada → 5');

  const card = index.at('ivy → 4');
  const word = people.at([4, 'name']);
  const start = card.homes.find((home) => home.parent !== word && home.d > 0).t;
  const [from, cell] = [card, word].map((part) => middleY(placeAt(film, part, start + 0.02)));
  ok(Math.abs(from - cell) < 12, `it does not start on its word: ${from} ${cell}`);
  for (const late of momentsBetween(0.12, 1.5, 0.05))
    near(placeAt(film, card, start + late).here, 1, 0.01);

  same(
    wordsAt(film, film.cues[1].t).filter((text) => text === 'ivy').length,
    2,
    'the word stays in the table and is in the list:',
  );
  const heights = index.kids.map((item) => placeAt(film, item, film.duration).y);
  same(
    heights,
    heights.toSorted((one, other) => one - other),
    'they do not stand in their order:',
  );
  same(problemsOf(film), []);
});

test('table: a line copied into the middle of a list flies there from its row, seen from the start', () => {
  let people;
  let items;
  let copy;
  const film = build(() => {
    people = makePeople();
    items = list(['ada → 5', 'ivy → 4']);
    show(row(items, people));
    say`Now ${() => {
      copy = items.insert(2, 'gus → 3', { from: people.at([3, 'name']), copy: true });
    }}gus goes in between them ${FILLER}.`;
  });

  const start = cueAt(film, 0, 'gus');
  const hereAt = (t) => placeAt(film, copy, t).here;
  let last = 0;
  for (const t of momentsBetween(start, start + 2.5)) {
    ok(hereAt(t) - last < 0.35, `it appears at once at ${(t - start).toFixed(2)}`);
    last = hereAt(t);
  }

  const seen = momentsBetween(start, start + 2.5).find((t) => hereAt(t) > 0.5);
  const from = placeAt(film, copy, seen);
  const word = placeAt(film, people.at([3, 'name']), seen);
  const end = placeAt(film, copy, film.duration);
  ok(
    Math.abs(middleY(from) - middleY(word)) < 20 && from.x > end.x + 100,
    `it starts at ${from.x}, ${from.y}`,
  );
  same(
    items.kids.map((item) => item.text),
    ['ada → 5', 'gus → 3', 'ivy → 4'],
  );
  same(problemsOf(film), []);
});

test('table: sort by a column, push, insert, pop, a row for the rows left out; wrong rows are told', () => {
  const film = build(() => {
    const people = makePeople();
    show(people);
    say`Now ${() => people.sort('name')}they stand by name ${FILLER}. ${() => {
      people.push([7, 'dev', 'Tokyo']);
      people.push('...');
    }}Then more of them ${FILLER}. ${() => {
      people.push([1, 'x']);
      people.at('nobody').mark();
      people.sort('age');
    }}Wrong.`;
  });

  const sorted = ['ada', 'ben', 'cho', 'gus', 'ivy', 'mia'];
  same(orderDown(film, film.cues[1].t, sorted), sorted);
  ok(wordsAt(film, film.duration).includes('dev'), 'the pushed row does not come');
  const problems = problemsOf(film);
  for (const what of [/2 words for 3 columns/, /nobody/, /age/]) expectAmong(problems, what);
});

test('table: keep() closes up the rows that stay, in the middle', () => {
  let cities;
  const film = build(() => {
    cities = table(
      ['n', 'city'],
      [
        [1, 'Oslo'],
        [2, 'Lima'],
        [3, 'Rome'],
        [4, 'Cairo'],
      ],
    );
    show(cities);
    say`one ${() => cities.keep([2, 3])}two three four.`;
  });
  same(problemsOf(film), []);
  same(
    clearWordsAt(film, film.duration).filter((word) => /[A-Z]/.test(word)),
    ['Lima', 'Rome'],
  );
  near(middleY(placeAt(film, cities, film.duration)), 540, 6);
});

test('table: a walk reads row after row while a number counts in step with the mark', () => {
  let people;
  let count;
  const film = build(() => {
    people = makePeople();
    count = number(0);
    show(row(people, count));
    say`Now ${() => people.walk(1, 6, (i) => count.to(i))}it reads one row after the other ${FILLER}.`;
  });

  const marks = marksOn(film, people);
  same(marks.length, 6);
  for (const [i, mark] of marks.entries())
    near(propAt(film, count, 'value', mark.until - 0.02), i + 1, 0.05, `at row ${i + 1}:`);
});

test('table: nine rows of five columns stay readable, and so do 640 pixels', () => {
  const LEAST_PX = 30; // 10 px of a video that is shown 640 px wide

  const film = build(() => {
    const orders = Array.from({ length: 9 }, (_, i) => {
      const state = i % 2 ? 'paid' : 'open';
      return [`A-${i}`, 'somebody', 'Singapore', state, 1000 * i];
    });
    const full = table(['order', 'customer', 'city', 'state', 'total'], orders, {
      label: 'orders',
    });
    show(full);
    say`This is ${() => full.at([4, 'state']).as('bad')}a full table ${FILLER}.`;
  });
  same(problemsOf(film), []);
  for (const { text, y0, y1 } of textsAt(film, film.duration))
    ok(y1 - y0 >= LEAST_PX, `"${text}" is ${(y1 - y0).toFixed(0)} px high`);
});

const HEADERS = ['way', 'you get', 'you pay', 'take it when'];

test('table: a line break in a cell gives it a second line, and its row the room for it from the start', () => {
  let ways;
  let names;
  const film = build(() => {
    ways = table(HEADERS, [
      ['event from S3', 'nothing to run', '-', 'files start it'],
      ['reading\nthe log', 'many can read', 'one more system', 'many teams\nlisten'],
    ]);
    show(ways);
    say`Now ${() => ways.at([1, 'you pay']).to('late by\na minute')}it comes late ${FILLER}.`;
    names = ways.copy('way');
    say`And ${() => show(row(names, ways))}these are the names ${FILLER}.`;
  });

  const at = film.cues[0].settled + 0.1;
  const [late, minute, get] = ['late by', 'a minute', 'nothing to run'].map((words) =>
    textsAt(film, at).find(({ text }) => text === words),
  );
  near(late.x0, minute.x0, 0.5);
  ok(minute.y0 >= late.y1 - 12, `the lines lie on each other: ${late.y1} ${minute.y0}`);
  near((late.y0 + minute.y1) / 2, (get.y0 + get.y1) / 2, 4, 'the middle of both lines:');

  const heightAt = (t) => placeAt(film, ways, t).h;
  near(heightAt(0.6), heightAt(at), 0.5, 'the row gets its room only when the words come:');
  ok(ways.at('reading the log') === ways.at([2, 1]), 'its words do not find it');
  same(names.kids[1].text, 'reading the log');
  same(problemsOf(film), []);
});

test('table: four columns and three rows may stand alone, and a ring on a row also points at the column that is named', () => {
  const film = build(() => {
    const ways = table(HEADERS, [
      ['event from S3', 'nothing to run', 'late by a minute', 'a file starts the work'],
      ['outbox and relay', 'any change counts', 'a relay to watch', 'no loss is allowed'],
      ['change data capture', 'many can read', 'one more system', 'many teams listen'],
    ]);
    show(ways);
    say`One two three four five six seven eight nine ten eleven twelve.`;
    say`Now ${() => ways.at(2).mark()}take it when no job may be lost.`;
  });

  same(everyProblem(film), []);
});
