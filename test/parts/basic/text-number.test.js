// text and number.
import { test } from 'node:test';
import { box, number, row, say, show, text, value } from 'onword';
import { letterOrigins } from '../../../src/parts/shared/text-diff.js';
import { textRows } from '../../../src/parts/shared/text-rows.js';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import {
  clearWordsAt,
  cueAt,
  momentsBetween,
  pictureSetsOut,
  placeAt,
  propAt,
  textsAt,
  wordsAt,
} from '../../support/probe.js';
import { middleOfTexts, sentenceAt, textNamed } from '../../support/screen.js';
import { toldBy } from '../../support/told.js';

const MIDDLE_PX = 960;

test('text: words that stay glide, the others fade; nothing fades that stays', () => {
  const film = build(() => {
    const words = text('one server');
    show(words);
    say`Here ${() => words.to('one big server')}it grows quite a bit now.`;
  });
  const start = cueAt(film, 0, 'it');
  for (const late of [0.1, 0.3, 0.5])
    for (const word of ['one', 'server']) near(textNamed(film, start + late, word).alpha, 1, 0.001);
  const [before, after] = [
    textNamed(film, start - 0.02, 'one server'),
    textNamed(film, start + 0.9, 'one big server'),
  ];
  ok(after.x1 > before.x1 + 40, 'server did not move over');
  same(sentenceAt(film, start + 1), 'one big server');
});

test('text: type() writes it after it has arrived, and what follows waits', () => {
  let words;
  let waiting;
  const film = build(() => {
    words = text('hello there');
    waiting = box('b');
    show(waiting);
    say`Now ${() => {
      show(row(words, waiting));
      words.type();
      waiting.as('good');
    }}write it down here for everybody to see.`;
  });
  const start = pictureSetsOut(film, 0, 'write');
  ok(!sentenceAt(film, start + 0.9).includes('hello'), 'it is there before it is written');
  const written = words.tracks.typed.end;
  ok(propAt(film, waiting, 'hue', written - 0.05) === null, 'the colour did not wait');
  near(propAt(film, words, 'typed', written), 1);
});

test('text: a long line goes on in rows that fit, also one without a space', () => {
  const MOST_LETTERS = 20;
  const rows = textRows('a '.repeat(50).trim(), MOST_LETTERS);
  same(
    rows.every((line) => line.to - line.from + line.indent <= MOST_LETTERS + 1),
    true,
    'every row fits, but for the space at its end:',
  );
  same(textRows(`  ${'x'.repeat(70)}`, 64).length, 2);
});

test('words: what only happens to be the same does not fly', () => {
  const kept = (before, after) => {
    const origins = letterOrigins(before, after);
    return [...after].filter((_, i) => origins[i] >= 0).join('');
  };
  same(kept('replicas: 3', 'replicas: 5'), 'replicas:');
  same(kept('a(b);\nif (x) {\n}', 'foo(y);'), '');
  same(kept('reply(200);', 'const a = 1;\nreply(200);'), 'reply(200);');
  const before = 'reply(200, user.orders.map(load));';
  const after = 'const all = user.orders.map(load);\nreply(200, all);';
  same(kept(before, after).includes('user.orders.map(load)'), true);
});

test('number: as many digits as its value needs where it rests, three figures at most', () => {
  const film = build(() => {
    const level = value(50);
    show(number(() => 100 - level.now, { unit: '%' }));
    say`One ${() => level.to(87.5)}two three four. Five ${() => level.to(98.4375)}six seven eight. Nine ${() => level.to(80)}ten eleven.`;
  });
  same(problemsOf(film), []);
  const rests = [0.4, ...film.cues.map((cue) => Math.min(cue.settled + 0.1, film.duration))];
  same(
    rests.map((t) => clearWordsAt(film, t)[0]),
    ['50', '12.5', '1.56', '20'],
  );
});

test('number: 1 has its own unit, % stands close, $ before, decimals come from what was written', () => {
  const shown = (...args) => {
    const film = build(() => {
      show(number(...args));
      say`Look at it.`;
    });
    return sentenceAt(film, 1);
  };
  same(shown(1, { unit: 'row|rows' }), '1 row');
  same(shown(2, { unit: 'row|rows' }), '2 rows');
  same(shown(0, { unit: 'row|rows' }), '0 rows');
  same(shown(1234.5, { unit: '$' }), '$1,234.5');
  same(shown(-3), '\u22123');
  same(shown(99.9, { unit: '%' }), '99.9 %');
  same(shown(12.345, { digits: 1 }), '12.3');
  const level = value(2);
  same(
    shown(() => level.now * 2.5),
    '5',
  );
});

test('number: digits keep their columns and the unit keeps beside them while it counts', () => {
  const GAP_PX = 20.3; // between the last digit and the unit, in a picture at 100 %

  let count;
  const film = build(() => {
    count = number(0, { unit: 'row|rows' });
    show(count);
    say`Now ${() => count.to(1000000)}it counts up to a million rows and that takes a while.`;
  });

  const start = cueAt(film, 0, 'it');
  near(middleOfTexts(film, start), MIDDLE_PX, 14, 'the middle at rest:');
  const { k } = placeAt(film, count, start);
  let last;
  for (const t of momentsBetween(start, start + 3)) {
    const texts = textsAt(film, t);
    const unit = texts.find((item) => /^rows?$/.test(item.text));
    const digits = texts.filter((item) => item !== unit);
    const end = Math.max(...digits.map((digit) => digit.x1));
    near((unit.x0 - end) / k, GAP_PX, 1, 'the gap to the unit:');
    if (last) ok(Math.abs(end - last) < 30 * k, `it jumps by ${end - last}`);
    last = end;
  }
});

test('number: before the first change and after the last it stands in the middle, whatever it was', () => {
  const film = build(() => {
    const count = number(1000000, { unit: 'rows' });
    show(count);
    say`Now ${() => count.to(987)}it shrinks to a few. ${() => count.to(3)}And then to nearly none at all.`;
  });
  for (const t of [0.1, film.duration]) near(middleOfTexts(film, t), MIDDLE_PX, 14, `at ${t}`);
});

test('number: a sum that a computer cannot write exactly has the digits that a person would write', () => {
  const film = build(() => {
    show(number(0.1 + 0.2));
    say`One two three.`;
  });
  same(wordsAt(film, 1), ['0.3']);
});

test('number: words instead of a number are told and never drawn', () => {
  const film = build(() => {
    const count = number('three');
    show(count);
    say`One ${() => count.to('four')}two three.`;
  });
  same(toldBy(film), [
    "number() needs a number, not 'three'",
    "number() needs a number, not 'four'",
  ]);
  same(wordsAt(film, 1), ['0']);
});
