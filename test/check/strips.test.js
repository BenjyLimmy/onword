// The rows of frames for look --strips.
import { test } from 'node:test';
import { box, custom, link, pause, row, say, show, think } from 'onword';
import { strips } from '../../src/check/index.js';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { wordsAt } from '../support/probe.js';

/** One sentence in which nothing happens but the picture, one with a letter on its way, one with a new state. */
function wayFilm() {
  const [a, b] = [box('sender'), box('store')];
  const way = link(a, b);
  show(row(a, b), way);
  say`One two three four five.`;
  say`Now ${() => way.send('letter')}one two three four five six.`;
  say`Then ${() => a.set({ state: 'no' })}one two three ${() => b.to('full')}four five six seven.`;
}

test('strips: a row for each sentence in which something goes or changes, and none for the others', () => {
  const film = build(wayFilm);
  same(
    strips(film).map((strip) => strip.row.n),
    [2, 3],
  );
});

test('strips: the frames go from before the first change to after the last one', () => {
  const film = build(wayFilm);
  const [way, states] = strips(film);
  const isOnWay = way.times.map((t) => wordsAt(film, t).includes('letter'));
  same([isOnWay[0], isOnWay[2]], [false, true]);
  ok(
    way.times.every((t, i) => !i || t > way.times[i - 1]),
    way.times.join(),
  );
  same(wordsAt(film, states.times[0]).includes('full'), false);
  ok(wordsAt(film, states.times.at(-1)).includes('full'));
  const own = film.events.filter((e) => e.kind === 'change' && e.cue?.line === 2);
  const [first, last] = own.map((e) => [e.t, e.t + e.d]);
  const within = ([from, to]) => states.times.filter((t) => t >= from && t <= to).length;
  ok(within(first) && within(last), 'no frame lies in one of the two changes');
});

test('strips: the window holds what changes and has the shape of the frame', () => {
  const film = build(wayFilm);
  for (const { window } of strips(film)) {
    const [x, y, w] = window;
    ok(w >= 960 && w <= 1920, `${w} px wide`);
    ok(x >= 0 && y >= 0 && x + w <= 1920.01 && y + (w * 9) / 16 <= 1080.01, window.join());
  }
});

test('strips: of a stretch only the sentences in which something changes there', () => {
  const film = build(wayFilm);
  const [way, states] = strips(film);
  same(strips(film, { from: 0, to: way.times.at(-1) }).length, 1);
  same(strips(film, { from: states.times[0], to: film.duration })[0].row.n, 3);
  same(strips(film, { from: 0, to: 0.5 }), []);
});

/** Two sentences: in the first a letter goes, in the second this happens to a drawing of two words. */
const rowsWhen = (happens) =>
  build(() => {
    const [a, b] = [box('sender'), box('store')];
    const way = link(a, b);
    const pic = custom({
      w: 900,
      h: 400,
      name: 'the sheet',
      state: { key: 1, bad: 0 },
      draw(pen, s) {
        pen.text('key', 200, 200, { size: 80, alpha: s.key });
        pen.rect(500, 100, 200, 200, { fill: s.bad > 0.5 ? 'red' : 'blue' });
      },
    });
    show(row(a, b, pic), way);
    say`Now ${() => way.send('letter')}one two three four five six.`;
    say`Then ${() => happens(pic)}one two three four five six seven eight nine ten.`;
  });

test('strips: what leaves and comes back in one sentence, or turns red and back, stands first and is named', () => {
  const told = (happens) =>
    strips(rowsWhen(happens)).map(({ row, fleeting }) => [row.n, ...fleeting]);
  same(
    told((pic) => pic.to({ key: 0 }, { key: 0 }, { key: 1 }, { d: 3 })),
    [[2, 'leaves and comes back: "key"'], [1]],
  );
  same(
    told((pic) => pic.to({ bad: 1 }, { bad: 1 }, { bad: 0 }, { d: 3 })),
    [[2, 'turns red and back: custom "the sheet"'], [1]],
  );
});

test('strips: what only leaves, or stays red, is in its order with the others', () => {
  const order = (happens) =>
    strips(rowsWhen(happens)).map(({ row, fleeting }) => [row.n, ...fleeting]);
  same(
    order((pic) => pic.to({ key: 0 }, { d: 2 })),
    [[1], [2]],
  );
  same(
    order((pic) => pic.to({ bad: 1 }, { d: 2 })),
    [[1], [2]],
  );
});

test('strips: a silence with many changes has rows of its own, with a frame for each change that begins', () => {
  const film = build(() => {
    const boxes = ['a', 'b', 'c', 'd', 'e', 'f'].map((name) => box(name));
    show(row(...boxes));
    say`One of them has it. ${() => boxes[0].set({ sub: 'first' })}And that is all of it.`;
    for (const [i, one] of boxes.entries()) {
      one.set({ sub: `n${i}` });
      pause(0.6);
    }
    say`Now it is over.`;
  });
  const rows = strips(film);
  const silent = rows.filter(({ row }) => /^nobody speaks for/.test(row.text));
  same(
    rows.map(({ row }) => row.n),
    [2, 'after 2', 'after 2'],
  );
  same(strips(film, { first: 2, last: 2 }).length, 3);
  same(strips(film, { first: 3, last: 3 }).length, 0);
  const times = silent.flatMap((strip) => strip.times);
  const shown = times.map((t) => wordsAt(film, t).filter((word) => /^n\d$/.test(word)).length);
  same(shown, [0, 1, 2, 3, 4, 5, 6]);
  ok(
    times.every((t, i) => !i || t > times[i - 1]),
    times.join(),
  );
});

test('strips: the sign for time to think is no difference between two frames', () => {
  const windowWith = (rest) => {
    const film = build(() => {
      const pic = custom({
        ...{ w: 1920, h: 1080, name: 'the sheet', state: { x: 0 } },
        draw: (pen, s) => pen.circle(300 + 100 * s.x, 300, 40, { fill: 'blue' }),
      });
      show(pic);
      say`Where does it go ${() => pic.to({ x: 1 }, { d: 4 })}now?`;
      rest();
      say`It went to the right.`;
    });
    const [{ window, times }] = strips(film);
    return {
      window,
      hasSign:
        JSON.stringify(film.frame(times.at(-1))) !== JSON.stringify(film.picture(times.at(-1))),
    };
  };
  const { window, hasSign } = windowWith(() => think(5));
  same(hasSign, true, 'no frame has the sign, so this shows nothing');
  same(window, windowWith(() => pause(5)).window);
  same(window[2], 960);
});

test('strips: of sentences by their numbers, and what happens in the silence behind one is its own', () => {
  const film = build(wayFilm);
  const rowsOf = (asked) => strips(film, asked).map(({ row }) => row.n);
  same(rowsOf({ first: 3, last: 3 }), [3]);
  same(
    rowsOf([
      { first: 1, last: 1 },
      { first: 2, last: 2 },
    ]),
    [2],
  );
  same(rowsOf({ first: 1, last: 1 }), []);
});
