// A board that gets several scenes in one call: one after the other, each when the one before is over.
import { test } from 'node:test';
import { board, say, show } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { clearWordsAt } from '../support/probe.js';
import { toldBy } from '../support/told.js';

const chain = {
  a: { at: [1, 1] },
  b: { at: [2, 1] },
  c: { at: [3, 1] },
  'a -> b': {},
  'b -> c': {},
  job: { card: 'job', in: 'a' },
};
/** A board, and what is done to it at the fifth word. */
const boardOf = (change) => {
  let map;
  const film = build(() => {
    map = board(chain);
    show(map);
    say`one two three four ${() => change(map)}five six seven eight nine ten eleven twelve thirteen fourteen.`;
  });
  return { film, map };
};
const keyOf = (map, name, prop) => map.things.get(name).tracks[prop].keys.at(-1);
const wayOf = (film) => film.events.filter(({ kind }) => kind === 'journey');

test('board steps: every scene is drawn, one after the other, as long as the words allow', () => {
  const { film, map } = boardOf((x) =>
    x.to({ a: { sub: 'first' } }, { b: { sub: 'second' } }, { c: { sub: 'third' } }),
  );
  same(toldBy(film), []);
  const [a, b, c] = ['a', 'b', 'c'].map((name) => keyOf(map, name, 'sub'));
  ok(b.t >= a.t + 0.6 && c.t >= b.t + 0.6, `${[a.t, b.t, c.t]}`);
  same(
    ['first', 'second', 'third'].filter((word) =>
      clearWordsAt(film, film.duration - 0.1).includes(word),
    ),
    ['first', 'second', 'third'],
  );
});

test('board steps: two cards that are sent go one after the other, each with the scene that names it', () => {
  const { film, map } = boardOf((x) =>
    x.to(
      { x1: { card: 'one', in: 'b' } },
      { x2: { card: 'two', in: 'c' } },
      { move: { x1: 'a', x2: 'a' } },
    ),
  );
  same(problemsOf(film), []);
  const [first, second] = wayOf(film);
  ok(second.t >= first.t + first.d, `${second.t} is before ${first.t + first.d}`);
  same(
    map.scenes.map(({ trips }) => trips.map(({ key }) => key)),
    [[], ['x1'], ['x2']],
  );
});

test('board steps: what comes after a card has arrived waits until that was written down', () => {
  const { film, map } = boardOf((x) =>
    x.to({ job: { in: 'b' } }, { b: { sub: 'try 1' } }, { b: { state: 'no' } }),
  );
  const [way] = wayOf(film);
  const [count, dies] = ['sub', 'state'].map((prop) => keyOf(map, 'b', prop));
  ok(count.t >= way.t + way.d - 0.01, 'the number counts when the card is there');
  ok(
    dies.t >= count.t + count.d,
    `it dies at ${dies.t}, and the number is there at ${count.t + count.d}`,
  );
});

test('board steps: { d } is the time of all of them, or of each', () => {
  const at = (d) => {
    const { map } = boardOf((x) => x.to({ a: { sub: 'first' } }, { b: { sub: 'second' } }, { d }));
    return ['a', 'b'].map((name) => keyOf(map, name, 'sub'));
  };
  const [a, b] = at(3);
  near(b.t - a.t, 1.5);
  same([a.d, b.d], [1.5, 1.5]);
  const [one, other] = at([0.4, 2]);
  near(other.t - one.t, 0.4);
  same([one.d, other.d], [0.4, 2]);
});

test('board steps: a thing that is called like an option is a thing', () => {
  const { film, map } = boardOf((x) => {
    x.to({ d: { card: 'PENDING', in: 'b' } });
    x.to({ job: { in: 'c' } }, { d: { card: 'READY' } });
  });
  same(toldBy(film), []);
  same(map.scene.d.card, 'READY');
});

test('board steps: off the stage all of them are there when it comes', () => {
  let map;
  const film = build(() => {
    map = board(chain);
    map.to({ job: { in: 'b' } }, { b: { sub: 'has it' } });
    show(map);
    say`one two three four five six seven eight.`;
  });
  same(film.events.filter(({ kind }) => kind === 'journey').length, 0);
  ok(clearWordsAt(film, 1.5).includes('has it'));
});

test('board steps: two calls begin at once, and an option that there is not is told', () => {
  const { map } = boardOf((x) => {
    x.to({ a: { sub: 'first' } });
    x.to({ b: { sub: 'second' } });
  });
  same(keyOf(map, 'a', 'sub').t, keyOf(map, 'b', 'sub').t);
  const { film } = boardOf((x) => x.to({ a: { sub: 'first' } }, { seconds: 3 }));
  same(toldBy(film), ['board.to() has no option "seconds"']);
});

test('board steps: two .to() begin at once, or where the first sends a card on its arrival, with what that changes', () => {
  const begins = (first) => {
    let map;
    const film = build(() => {
      map = board({
        a: { at: [1, 1] },
        b: { at: [2, 1] },
        c: { at: [3, 1] },
        'a -> b': {},
        job: { card: 'job', in: 'a' },
      });
      show(map);
      say`one two three four ${() => map.to(first).to({ c: { state: 'no' } })}five six seven eight nine ten.`;
    });
    const [b, c] = ['b', 'c'].map((name) => map.things.get(name).tracks.state.keys.at(-1).t);
    const { trip } = map.things.get('job').tracks;
    const goes = trip.keys.at(-1);
    return { b, c, cue: film.cues[0].t, arrives: goes && goes.t + goes.d };
  };
  const together = begins({ b: { state: 'ok' } });
  near(together.b, together.cue, 0.01);
  near(together.c, together.cue, 0.01);
  const sent = begins({ job: { in: 'b' }, b: { state: 'ok' } });
  near(sent.b, sent.arrives, 0.01);
  near(sent.c, sent.arrives, 0.01);
});
