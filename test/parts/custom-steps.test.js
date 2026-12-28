// Words and whole numbers in the state of a drawing: the old one fades and the new one comes, and nothing between them is ever seen.
import { test } from 'node:test';
import { board, custom, say, show, value } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { momentsBetween, sameBackwards } from '../support/probe.js';
import { expectText } from '../support/problems.js';
import { toldBy } from '../support/told.js';

/** A row of a table: its state is a word, its tries are counted, and `lit` glides. */
const row = (more = {}) =>
  custom({
    w: 1400,
    h: 300,
    name: 'the row',
    state: { is: 'UPLOADED', tries: 0, lit: 0 },
    steps: ['tries'],
    draw(pen, s) {
      pen.text('42', 100, 100, { size: 72 });
      pen.text(s.is, 500, 100, { size: 72 });
      pen.text(`tries ${s.tries}`, 1000, 100, { size: 72 });
      pen.rect(0, 200, 1400 * s.lit, 20, { fill: 'blue' });
    },
    ...more,
  });

const filmOf = (change, make = row) => {
  let pic;
  const film = build(() => {
    pic = make();
    show(pic);
    say`one two three four ${() => change(pic)}five six seven eight nine ten eleven twelve.`;
    say`And it goes on for a while longer.`;
  });
  return { film, pic };
};

/** Every text of the film with the least and the most that is seen of it. */
function wordsOf(film, from = 0.5, until = film.duration) {
  const seen = new Map();
  for (const t of momentsBetween(from, until, 1 / 60))
    for (const { text, alpha = 1 } of inspect(film.frame(t)))
      if (text && alpha > 0.01) seen.set(text, [...(seen.get(text) ?? []), [t, alpha]]);
  return seen;
}

test('custom steps: a word turns over, and no other word is seen on the way', () => {
  const { film } = filmOf((pic) => pic.to({ is: 'READY' }));
  same(toldBy(film), []);
  const seen = wordsOf(film);
  same([...seen.keys()].sort(), ['42', 'READY', 'UPLOADED', 'tries 0']);
  const [old, fresh] = [seen.get('UPLOADED'), seen.get('READY')];
  ok(old.at(-1)[0] < fresh[0][0], 'the old one is gone before the new one comes');
  ok(fresh[0][0] - old.at(-1)[0] < 0.2, 'with no gap between them');
  ok(
    old.some(([, a]) => a > 0.2 && a < 0.8) && fresh.some(([, a]) => a > 0.2 && a < 0.8),
    'softly',
  );
  ok(
    seen.get('42').every(([, a]) => a === 1),
    'what stays stands still',
  );
  sameBackwards(film);
});

test('custom steps: a number that is named as a step never shows what lies between', () => {
  const { film } = filmOf((pic) => pic.to({ tries: 5, is: 'FAILED' }));
  same([...wordsOf(film).keys()].filter((word) => word.startsWith('tries')).sort(), [
    'tries 0',
    'tries 5',
  ]);
});

test('custom steps: alone it turns at its word; beside what glides, at the half of that', () => {
  const turnAt = (change) => {
    const { film, pic } = filmOf(change);
    const { t, d } = pic.tracks.is.keys[0];
    return { from: t - film.cues[0].t, d };
  };
  same(
    turnAt((pic) => pic.to({ is: 'READY' })),
    { from: 0, d: 0.6 },
  );
  same(
    turnAt((pic) => pic.to({ is: 'READY' }, { d: 1 })),
    { from: 0, d: 1 },
  );
  const beside = turnAt((pic) => pic.to({ is: 'READY', lit: 1 }, { d: 3 }));
  near(beside.from + beside.d / 2, 1.5);
  near(beside.d, 0.6);
  const second = turnAt((pic) => pic.to({ lit: 1 }, { is: 'READY' }, { d: [1, 2] }));
  near(second.from, 1);
  near(second.d, 0.6);
});

test('custom steps: two that turn at different times fade each in its own time', () => {
  const { film } = filmOf((pic) => pic.to({ is: 'READY' }, { tries: 1 }, { d: [0.3, 1] }));
  const seen = wordsOf(film);
  same([...seen.keys()].sort(), ['42', 'READY', 'UPLOADED', 'tries 0', 'tries 1']);
  ok(
    seen.get('tries 0').every(([t, a]) => a === 1 || t > film.cues[0].t + 0.29),
    'the second one is whole until its own time',
  );
});

test('custom steps: a jump and set() turn them too', () => {
  for (const verb of ['jump', 'set']) {
    const { film } = filmOf((pic) => pic[verb]({ is: 'READY', tries: 3 }));
    same(toldBy(film), []);
    same([...wordsOf(film).keys()].sort(), ['42', 'READY', 'UPLOADED', 'tries 0', 'tries 3']);
  }
});

test('custom steps: a drawing on a board has them too', () => {
  const make = () =>
    board({
      row: {
        at: [1, 1],
        w: 900,
        h: 200,
        is: 'UPLOADED',
        tries: 0,
        steps: ['tries'],
        lit: 0,
        draw(pen, v) {
          pen.text(`${v.is} ${v.tries}`, 450, 100, { size: 72 });
          pen.rect(0, 180, 900 * v.lit, 10, { fill: 'blue' });
        },
      },
    });
  const { film } = filmOf((map) => map.to({ row: { is: 'FAILED', tries: 5 } }), make);
  same(toldBy(film), []);
  same([...wordsOf(film).keys()].sort(), ['FAILED 5', 'UPLOADED 0']);
});

test('custom steps: what cannot turn over is told, with the repair', () => {
  const told = (change, make) => filmOf(change, make).film.problems;
  const [word] = told((pic) => pic.to({ lit: 'full' }));
  expectText(word.what, /the state 'lit' of custom "the row" began as a number, and gets 'full'/);
  expectText(word.fix, /state: \{ lit: 'full' \}/);
  const [name] = told(
    () => {},
    () => row({ steps: ['trys'] }),
  );
  expectText(name.what, /has no state 'trys'/);
  expectText(name.fix, /'tries'/);
  const [follows] = told(
    () => {},
    () => row({ state: { is: '', tries: value(0), lit: 0 } }),
  );
  expectText(follows.what, /'tries' .* follows a value/);
});
