// Every option of zoom() and of pen.part() changes the picture or is told of, like those of the parts.
import { test } from 'node:test';
import { box, custom, row, say, show, zoom } from 'onword';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';

const LOOKS = [1.6, 2, 2.4, 3, 4, 5.5];
const framesOf = (film) => JSON.stringify(LOOKS.map((t) => film.frame(t)));

/** The names of the calls that change nothing against `plain`, of which nobody is told. */
const silentOf = (calls, make, plain) => {
  const before = make(plain);
  same(before.problems, []);
  return Object.entries(calls)
    .filter(([, call]) => {
      const film = make(call);
      return !film.problems.length && framesOf(film) === framesOf(before);
    })
    .map(([name]) => name);
};

/** A film in which one part fills the picture, one is small, one is not there, and `run` moves the camera. */
const withCamera = (run) =>
  build(() => {
    const [web, db, far] = [box('web'), box('db'), box('far')];
    const land = custom({
      w: 1920,
      h: 1080,
      name: 'the land',
      places: { town: [300, 300, 40, 22] },
      draw(pen) {
        pen.rect(0, 0, 1920, 1080, { fill: 'sunk' });
        pen.rect(300, 300, 40, 22, { fill: 'blue' });
      },
    });
    show(land, row(web, db));
    say`One ${() => run({ web, db, far, land })}two three four five six seven eight nine ten eleven.`;
  });

test('silent calls: every way to call zoom() is seen or told', () => {
  const toPart = {
    'a part': ({ web }) => zoom(web),
    'a place': ({ land }) => zoom(land.at('town')),
    'what fills the picture': ({ land }) => zoom(land),
    'back from the whole': () => zoom(),
    'what is not there': ({ far }) => zoom(far),
  };
  same(
    silentOf(toPart, withCamera, () => {}),
    [],
  );
  const withOptions = {
    times: ({ web }) => zoom(web, 1.4),
    'no number': ({ web }) => zoom(web, 'close'),
    'less than once': ({ web }) => zoom(web, 0.5),
    d: ({ web }) => zoom(web, { d: 3 }),
    'd that is no number': ({ web }) => zoom(web, { d: 'long' }),
    keep: ({ web, db }) => zoom(web, { keep: db }),
    'keep what is not there': ({ web, far }) => zoom(web, { keep: far }),
    'keep the goal': ({ web }) => zoom(web, { keep: web }),
    'another option': ({ web }) => zoom(web, { speed: 2 }),
  };
  same(
    silentOf(withOptions, withCamera, ({ web }) => zoom(web)),
    [],
  );
});

test('silent calls: every option of pen.part() is seen or told', () => {
  const withPart = (options) =>
    build(() => {
      const web = box('web');
      const draw = (pen) => pen.part(web, 400, 300, options);
      show(row(custom({ w: 800, h: 600, name: 'pic', draw }), web));
      say`One two three four five six seven eight.`;
    });
  const calls = {
    scale: { scale: 2 },
    rotate: { rotate: 30 },
    alpha: { alpha: 0.4 },
    copy: { copy: true },
    'another option': { size: 40 },
  };
  same(silentOf(calls, withPart, {}), []);
});
