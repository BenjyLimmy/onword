// board: what a mark, the camera and a sound do with several things of it.
import { test } from 'node:test';
import { board, say, show, think, zoom } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { placeAt } from '../support/probe.js';

const LONG = 'and that takes so many words that all is over by now.';

/** A board of three plates side by side, of which something is said. */
function row(at, more = {}) {
  let map;
  const film = build(() => {
    map = board({
      a: { at: [1, 1] },
      b: { at: [2, 1] },
      c: { at: [3, 1] },
      job: { card: 'job', in: 'a' },
      'a -> b': {},
      'b -> c': {},
      ...more,
    });
    show(map);
    say`This is how it is at first, ${LONG}`;
    say`Now ${() => at(map)}something is said of it, ${LONG}`;
  });
  return { film, map };
}

const markedIn = ({ film }) => film.marks.map(({ target }) => target.title.replace(/ in .*/, ''));

test('board: two that are marked together have a ring each when a third stands between them', () => {
  same(markedIn(row((map) => map.mark(['a', 'c']))), ['"a job"', '"c"']);
  same(markedIn(row((map) => map.mark(['a', 'b']))), ['"a job b"']);
  same(markedIn(row((map) => map.mark(['b', 'c']))), ['"b c"']);
  const { film } = row((map) => map.mark(['a', 'c'], { hold: true }));
  same(problemsOf(film), []);
  const [one, other] = film.marks;
  same([one.from, one.until, one.hold], [other.from, other.until, other.hold]);
});

test('zoom: several parts of a list are seen together', () => {
  for (const goal of [(map) => [map.at('b'), map.at('c')], (map) => map.at('b', 'c')]) {
    const { film, map } = row((all) => zoom(goal(all)));
    same(problemsOf(film), []);
    const t = film.duration - 0.2;
    const [x, y, k] = film.camera.at(t);
    ok(k > 1.05, `the camera goes ${k} times nearer`);
    for (const name of ['b', 'c']) {
      const box = placeAt(film, map.at(name), t);
      const [left, right] = [box.x, box.x + box.w].map((at) => (at - x) * k + 960);
      const [top, low] = [box.y, box.y + box.h].map((at) => (at - y) * k + 540);
      ok(left > 0 && right < 1920 && top > 0 && low < 1080, `${name} is seen whole`);
    }
  }
});

for (const [name, given, says] of [
  ['nothing', [], /got an empty list/],
  ['a word', ['b'], /got 'b'/],
])
  test(`zoom: a list with ${name}: told`, () => {
    const told = problemsOf(row(() => zoom(given)).film);
    ok(
      told.some((text) => says.test(text)),
      told.join('\n'),
    );
  });

const soundsOf = (film) => film.sounds.map(({ kind, isNamed }) => `${kind}${isNamed ? '!' : ''}`);

test('board: a scene has a sound, heard when all has arrived', () => {
  const still = row((map) => map.to({ b: { sub: 'has it' } }, { sound: 'tick' })).film;
  same(soundsOf(still), ['tick!']);
  const { film } = row((map) => map.to({ job: { in: 'c' } }, { sound: 'arrive' }));
  same(soundsOf(film), ['arrive!']);
  const way = film.events.find(({ kind }) => kind === 'journey');
  near(film.sounds[0].t, way.t + way.d, 0.02);
  same(soundsOf(row((map) => map.to({ job: { in: 'c' } })).film), ['send', 'arrive']);
  ok(/no sound 'bang'/.test(problemsOf(row((map) => map.to({}, { sound: 'bang' })).film)[0]));
});

test('board: of several steps each may have a sound of its own, and one without it is heard as usual', () => {
  const heard = (sound) =>
    soundsOf(row((map) => map.to({ job: { in: 'c' } }, { b: { sub: 'has it' } }, { sound })).film);
  same(heard([undefined, 'tick']), ['send', 'arrive', 'tick!']);
  same(heard([false, 'tick']), ['tick!']);
  same(heard(['ok']), ['ok!', 'tick']);
});

test('board: a jump begins from the first scene, or from here', () => {
  const now = (from) => {
    const { film, map } = row((all) => {
      all.to({ b: { state: 'no' }, c: null });
      all.jump({ a: { sub: 'again' } }, from && { from });
    });
    same(problemsOf(film), []);
    return Object.entries(map.scene)
      .filter(([, { at }]) => at)
      .map(([key, { state, sub }]) => [key, state ?? sub].join(' '));
  };
  const first = ['a again', 'b ', 'c '];
  same(now(), first);
  same(now('start'), first);
  same(now('here'), ['a again', 'b no']);
  ok(
    /cannot jump from 'there'/.test(
      problemsOf(row((map) => map.jump({}, { from: 'there' })).film)[0],
    ),
  );
});

/** In the corner at the bottom right the sign begins here. */
const SIGN_LEFT_PX = 1736;

test('board: words at its foot leave the sign for time to think its corner, and stand in the middle otherwise', () => {
  const question = 'Which of the two does it take first, and what does the other do?';
  const wordsAt = (isAsked, text) => {
    const film = build(() => {
      const map = board(
        { a: { at: [1, 1] }, b: { at: [2, 1] }, 'a -> b': {}, ask: { words: text } },
        { letters: 1.1 },
      );
      show(map);
      say`This is how it is, ${LONG}`;
      if (isAsked) think(4);
      say`And this is how it goes on, ${LONG}`;
    });
    same(problemsOf(film), []);
    const t = film.rests[0]?.from + 2 || 1;
    return inspect(film.frame(t)).find((item) => item.text === text);
  };
  const middle = ({ x0, x1 }) => (x0 + x1) / 2;
  near(middle(wordsAt(false, question)), 960, 2);
  const asked = wordsAt(true, question);
  ok(asked.x1 < SIGN_LEFT_PX, `they end at ${asked.x1}`);
  near(middle(wordsAt(true, 'Which one?')), 960, 2);
});
