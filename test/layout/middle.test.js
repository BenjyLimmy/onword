// How long a picture may stand beside the middle of the frame for what comes later, and how it
// moves when it has to.
import { test } from 'node:test';
import { box, code, col, list, number, row, say, show, text } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectUnmoved } from '../support/movement.js';
import { bottom, middleX, middleY, momentsBetween, placeAt } from '../support/probe.js';
import { words } from '../support/words.js';

const [MIDDLE_X, MIDDLE_Y] = [960, 540];

/** A list that a question joins at once, and two more things after so many long sentences. */
const filmWithLateCompany = (sentencesBetween) => {
  let numbers;
  let question;
  let late;
  const film = build(() => {
    numbers = list([3, 8, 12, 17], { across: true });
    question = text('Where is 12?');
    late = [list([3, 8, 12, 17], { across: true }), text('and a line')];
    const column = col(numbers);
    show(column);
    say`One two three ${() => column.add(question, { before: numbers })}four five six.`;
    for (let i = 0; i < sentencesBetween; i++) say`${words(12)}.`;
    say`One two ${() => column.add(...late)}three four five six.`;
  });
  return { film, numbers, question, late };
};

/** The height of the middle of several things together. */
const middleOfAll = (film, things, t) => {
  const places = things.map((thing) => placeAt(film, thing, t));
  return (Math.min(...places.map((place) => place.y)) + Math.max(...places.map(bottom))) / 2;
};

test('keep: a picture stands in the middle until something comes much later, and moves once, slowly, in the silence before the sentence that brings it', () => {
  const { film, numbers, question, late } = filmWithLateCompany(3);
  const { glides } = film.pictures[0];
  same(
    glides.map((glide) => glide.why),
    ['middle'],
  );
  const [{ t: from }] = glides;
  const seconds = film.paceAt(from);
  const to = from + seconds;

  const early = [numbers, question];
  near(middleOfAll(film, early, from - 0.1), MIDDLE_Y, 60, 'the middle before');
  near(
    middleOfAll(film, [...early, ...late], film.duration),
    MIDDLE_Y,
    60,
    'the middle at the end',
  );
  ok(Math.abs(middleOfAll(film, early, film.duration) - MIDDLE_Y) > 90, 'it did not have to move');

  const silence = {
    from: film.lines.at(-2).words.at(-1).end,
    to: film.lines.at(-1).words[0].start,
  };
  ok(seconds >= 1, `it moves in ${seconds} s`);
  ok(
    from >= silence.from && to <= silence.to + 0.01,
    `it moves from ${from} to ${to}, and the silence is from ${silence.from} to ${silence.to}`,
  );

  const { y } = placeAt(film, numbers, to + 0.02);
  for (const t of momentsBetween(to, film.duration, 0.1))
    near(placeAt(film, numbers, t).y, y, 0.01, `the list at ${t.toFixed(1)} s`);
});

test('keep: what comes at once has its room from the start', () => {
  let numbers;
  const film = build(() => {
    numbers = list([3, 8, 12, 17], { across: true });
    const column = col(numbers);
    show(column);
    say`One ${() => column.add(text('Where is 12?'), list([3, 8, 12, 17], { across: true }))}two three four.`;
    say`${words(12)}.`;
  });

  same(film.pictures[0].glides, []);
  expectUnmoved(film, numbers);
});

test('keep: room kept for later does not leave a picture at the edge for long: then the others move once, and tell why', () => {
  let a;
  const film = build(() => {
    a = box('a');
    const cards = row(a);
    show(cards);
    say`${words(20)}`;
    say`${words(20)}`;
    say`One ${() => cards.add(code('a line of code that is as long as half the frame is'))}two three four five.`;
  });

  const off = Math.abs(middleX(placeAt(film, a, 2)) - MIDDLE_X);
  ok(off <= 232, `a stands ${Math.round(off)} px off the middle`);
  const { glides } = film.pictures[0];
  ok(glides.length <= 1 && glides.every(({ why }) => why === 'middle'), JSON.stringify(glides));
});

test('keep: a counter added to a text over a list moves neither, though much more comes later', () => {
  const sorted = [3, 8, 12, 17, 21, 26, 34, 39, 45, 52, 58, 63, 71, 80, 94];
  const counter = () =>
    number(0, { unit: 'look, one after the other|looks, one after the other', size: 'l' });
  let question;
  let numbers;
  let count;
  const film = build(() => {
    question = text('Where is 58?', { size: 'l' });
    numbers = list(sorted, { across: true });
    count = counter();
    const column = col(question, numbers);
    show(column);
    say`${words(10)}.`;
    say`One two three four five ${() => column.add(count)}six seven eight nine.`;
    for (let i = 0; i < 2; i++) say`${words(10)}.`;
    say`One two ${() => column.add(list(sorted, { across: true, as: 'good' }), counter())}three four five.`;
    for (let i = 0; i < 4; i++) say`${words(10)}.`;
  });

  const counted = film.lines[3].words[0].start;
  for (const thing of [question, numbers])
    near(placeAt(film, thing, counted).y, placeAt(film, thing, 0.2).y, 1, `${thing.title} moves:`);
  ok(placeAt(film, count, counted).here > 0.9, 'the counter is not there');
});

test('keep: room that is kept for later leaves the picture off its middle only until the next change', () => {
  let till;
  const film = build(() => {
    till = box('till', { sub: '1 minute' });
    const column = col(till);
    show(column);
    say`${words(10)}. ${() => column.add(list(['a', 'b', 'c', 'd', 'e']))}Eleven twelve thirteen fourteen.`;
  });

  near(middleY(placeAt(film, till, 1)), MIDDLE_Y, 60);
  ok(middleY(placeAt(film, till, film.duration)) < 400, 'it does not make room');
});
