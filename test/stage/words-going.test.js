// Words that go out of a text, a code panel, a box or a row, and become something elsewhere.
import { test } from 'node:test';
import { add, all, box, code, list, row, say, show, table, text } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { cueAt, momentsBetween, textsAt } from '../support/probe.js';

const WAITS = 'one two three four five six seven eight nine ten.';

/** A film in which `x` comes from a piece of `whole` at the third word. */
function going(whole, x, piece, options) {
  return build(() => {
    show(row(whole()));
    say`One two ${() => add(x(), { from: piece(), ...options })}three ${WAITS}`;
  });
}

const seen = (film, t, words) => textsAt(film, t).filter((item) => item.text === words);
const joined = (film, t) =>
  textsAt(film, t)
    .map((item) => item.text)
    .join('');

const SOURCES = {
  text: (words) => text(`It takes ${words} minutes`),
  code: (words) => code('yaml', `time: ${words}\noven: hot`),
  box: (words) => box('oven', { sub: `for ${words} minutes` }),
  row: (words) => table(['dish', 'time'], [['cake', words]]),
};

for (const [name, make] of Object.entries(SOURCES)) {
  test(`${name}: words that become a text go there, and are never seen twice`, () => {
    let whole;
    const film = going(
      () => {
        whole = make('40');
        return whole;
      },
      () => text('40'),
      () => whole.at('40'),
    );
    const start = cueAt(film, 0, 'three');
    const from = seen(film, start - 0.1, '40')[0]?.x0;
    const places = momentsBetween(start + 0.1, film.duration, 1 / 30).map((t) => {
      const all = seen(film, t, '40');
      same(all.length, 1, `the words at ${t.toFixed(2)}`);
      return all[0].x0;
    });
    const between = places.filter((x) => x > places[0] + 20 && x < places.at(-1) - 20);
    ok(between.length > 5, `it goes from ${from} to ${places.at(-1)} and is seen on the way`);
  });
}

test('a copy leaves the words where they are', () => {
  let whole;
  const film = going(
    () => {
      whole = SOURCES.text('40');
      return whole;
    },
    () => text('40'),
    () => whole.at('40'),
    { copy: true },
  );
  same(joined(film, film.duration), 'It takes 40 minutes40');
});

test('the other words of a text and of a row stay where they are', () => {
  const placeOf = (make, words, other) => {
    let whole;
    const film = going(
      () => {
        whole = make(words);
        return whole;
      },
      () => text(words),
      () => whole.at(words),
    );
    const at = (t) => textsAt(film, t).filter((item) => item.text.includes(other))[0];
    const [before, after] = [at(cueAt(film, 0, 'three') - 0.2), at(cueAt(film, 0, 'three') + 0.1)];
    near(after.x1 - before.x1, 0, 0.6, `${other} beside ${words}`);
  };
  placeOf(SOURCES.text, '40', 'minutes');
  placeOf((words) => table(['name', 'city'], [[words, 'Oslo']]), 'mia', 'Oslo');
});

test('what says the same words comes round them: they stand still from the moment they are there', () => {
  let number;
  let file;
  const film = build(() => {
    number = text('40');
    file = code('yaml', 'time: 40\noven: hot');
    show(row(number));
    say`One two ${() => add(file, { from: number })}three ${WAITS}`;
  });
  same(problemsOf(film), []);
  const appears = momentsBetween(cueAt(film, 0, 'three'), film.duration, 1 / 60).find((t) =>
    joined(film, t).includes('time'),
  );
  const middleAt = (t) => {
    const [one] = textsAt(film, t).filter((item) => item.text.endsWith('40'));
    return (one.x1 + one.x1) / 2;
  };
  near(middleAt(appears + 0.15), middleAt(film.duration), 14);
});

test('several words go each to its own place in a list and in a row', () => {
  const film = build(() => {
    const [a, b] = [text('Ana'), text('Ben')];
    show(row(b, a));
    say`One two ${() => add(list(['Ana', 'Ben', 'Cleo']), { from: [a, b] })}three ${WAITS}`;
  });
  same(problemsOf(film), []);
  const end = textsAt(film, film.duration);
  const late = textsAt(film, cueAt(film, 0, 'three') + 0.75);
  for (const name of ['Ana', 'Ben']) {
    const one = late.find((item) => item.text === name);
    near(one.y0, end.find((item) => item.text === name).y0, 14, name);
  }
});

test('some words of a text, a code panel and a box become others', () => {
  const parts = [];
  const film = build(() => {
    parts.push(...['text', 'code', 'box'].map((name) => SOURCES[name]('40')));
    show(row(...parts));
    say`One ${() => all(...parts.map((part) => part.at('40'))).to('45')}two three ${WAITS}`;
  });
  const [words, panel, oven] = parts;
  same([words.text, panel.text], ['It takes 45 minutes', 'time: 45\noven: hot']);
  same(
    film.at(film.duration, () => oven.read().sub),
    'for 45 minutes',
  );
});

test('the gap that words left gets new ones', () => {
  let whole;
  const film = build(() => {
    whole = SOURCES.code('40');
    const time = whole.at('40');
    show(row(whole));
    say`One ${() => add(text('40'), { from: time })}two three four five ${() => time.to('T')}six seven eight ${WAITS}`;
  });
  same(
    film.at(cueAt(film, 0, 'five'), () => whole.read().src),
    'time: □□\noven: hot',
  );
  same(whole.text, 'time: T\noven: hot');
});

test('what a box holds beside it goes elsewhere whole, and its own words stay', () => {
  let oven;
  const film = build(() => {
    oven = box('oven', { sub: 'for 40 minutes' });
    const time = text('40');
    show(row(oven));
    oven.hold(time);
    say`One two ${() => add(code('yaml', 'time: 40'), { from: time })}three ${WAITS}`;
  });
  same(problemsOf(film), []);
  ok(joined(film, film.duration).includes('for 40 minutes'), joined(film, film.duration));
});

test('words with a colour of the film have it on the whole way', () => {
  const film = build(
    () => {
      const whole = text('It takes long');
      show(row(whole));
      say`One two ${() => add(list(['long', 'short']), { from: whole.at('long') })}three ${WAITS}`;
    },
    { colours: { slow: ['red', 'long'] } },
  );
  const start = cueAt(film, 0, 'three');
  for (const t of momentsBetween(start + 0.1, start + 1, 1 / 30))
    ok(
      `${seen(film, t, 'long')[0].fill}`.includes('red'),
      `${seen(film, t, 'long')[0].fill} at ${t}`,
    );
});
