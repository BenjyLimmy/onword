// One thing laid on another: what is equal is drawn once, what differs is seen, and it comes off again.
import { test } from 'node:test';
import { add, bars, box, code, list, remove, row, say, show, table, text } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { cueAt, placeAt, textsAt } from '../support/probe.js';
import { seenAt } from '../support/screen.js';

const WAITS = 'four five six seven eight nine ten eleven twelve.';

/** Two parts side by side, the second laid on the first and taken off again. */
function laid(make) {
  let a;
  let b;
  const film = build(() => {
    [a, b] = make();
    show(row(a, b));
    say`One two ${() => b.layOn(a)}three ${WAITS}`;
    say`One two ${() => b.liftOff()}three ${WAITS}`;
  });
  return { film, a, b, lies: cueAt(film, 1, 'two'), before: 0.5 };
}

const letters = (film, t) =>
  textsAt(film, t)
    .map((item) => item.text)
    .join('')
    .replace(/\s/g, '');

const PAIRS = {
  'a code panel': [
    () => ['1', '4'].map((n) => code('yaml', `n: ${n}\nimage: web`)),
    'n:1image:web4',
  ],
  'a text': [() => ['40', '45'].map((n) => text(`It takes ${n} minutes`)), 'Ittakes40minutes5'],
  'a list': [
    () => ['salt', 'milk'].map((one) => list(['flour', one, 'eggs'])),
    'floursalteggsmilk'.length,
  ],
  'a table': [
    () =>
      ['9', '8'].map((n) =>
        table(
          ['day', 'opens'],
          [
            ['Mon', n],
            ['Tue', '7'],
          ],
        ),
      ),
    'dayopensMon9Tue78',
  ],
  'a box': [() => ['12', '13'].map((n) => box('ticket', { sub: `seat ${n}` })), 'ticketseat123'],
};

for (const [name, [make, expected]] of Object.entries(PAIRS)) {
  test(`${name}: equal letters are drawn once, those that differ on each other`, () => {
    const { film, lies } = laid(make);
    same(problemsOf(film), []);
    const now = letters(film, lies);
    if (typeof expected === 'number') ok(now.length <= expected, now);
    else same([...now].sort().join(''), [...expected].sort().join(''));
  });
}

test('it goes back to where it was, and nothing is left of the visit', () => {
  const { film, a, b, before } = laid(PAIRS['a code panel'][0]);
  for (const part of [a, b]) {
    const [was, is] = [placeAt(film, part, before), placeAt(film, part, film.duration)];
    near(is.x, was.x, 0.5);
    near(is.y, was.y, 0.5);
  }
  same(letters(film, film.duration), letters(film, before));
});

test('its place beside the other stays empty while it is away', () => {
  const { film, a, b, before, lies } = laid(PAIRS['a code panel'][0]);
  near(placeAt(film, b, lies).x, placeAt(film, a, lies).x, 0.5);
  near(placeAt(film, b, lies).y, placeAt(film, a, lies).y, 0.5);
  ok(placeAt(film, a, before).k > 0);
});

test('of bars only the one that differs keeps an edge of its own', () => {
  const { film, lies, before } = laid(() =>
    [5, 2].map((tue) => bars({ Mon: 3, Tue: tue, Wed: 4 }, { max: 6 })),
  );
  const rects = (t) => seenAt(film, t).filter((item) => item.kind === 'rect').length;
  same(rects(before), 6);
  same(rects(lies), 4);
});

test('it is told when hardly a letter falls on the same one', () => {
  const { film } = laid(() =>
    ['salt', 'sugar'].map((what) => text(`${what} goes into the dough first`)),
  );
  ok(problemsOf(film).some((what) => /only \d+ of its \d+ letters/.test(what)));
});

test('what cannot be laid is told: a piece, itself, what is not there; and what lies on nothing cannot come off', () => {
  const told = (fn) => {
    let a;
    let b;
    const film = build(() => {
      [a, b] = [code('yaml', 'n: 1'), code('yaml', 'n: 2')];
      show(row(a, b));
      say`One ${() => fn(a, b)}two three four five six.`;
    });
    return film.problems.map((problem) => problem.what).join('; ');
  };
  ok(told((a, b) => b.at('2').layOn(a)).includes('cannot lie on another'));
  ok(told((a) => a.layOn(a)).includes('on itself'));
  ok(told((a) => box('new').layOn(a)).includes('not in the picture'));
  ok(told((_a, b) => b.liftOff()).includes('lies on nothing'));
});

test('what differs can be taken out of both, and one is left', () => {
  let a;
  const film = build(() => {
    let b;
    [a, b] = [code('yaml', 'n: 1\nimage: web'), code('yaml', 'n: 4\nimage: web')];
    show(row(a, b));
    say`One two ${() => b.layOn(a)}three ${WAITS}`;
    say`One two ${() => add(row(text('1'), text('4')), { from: [a.at('1'), b.at('4')] })}three ${WAITS}`;
    say`One two ${() => remove(b)}three ${WAITS}`;
  });
  same(problemsOf(film), []);
  same([...letters(film, film.duration)].sort().join(''), [...'n:image:web14'].sort().join(''));
});

test('what is there already does not come from something else, and the message names layOn()', () => {
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    show(row(a, b));
    say`One ${() => add(a, { from: b })}two three.`;
    remove(b);
  });
  const told = film.problems.find((problem) => problem.what.includes('already in the picture'));
  ok(told.fix.includes('layOn'), told.fix);
});
