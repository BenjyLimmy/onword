// What one function ends and brings back: the end is seen first.
import { test } from 'node:test';
import { box, link, row, say, show } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { cueAt, drawnFor, journeyOf, placeAt, propAt } from '../support/probe.js';

const LINE = 'three four five six seven eight nine ten eleven twelve thirteen.';

/** A film in which `act` runs at the word two. */
function filmOf(act) {
  const made = {};
  made.film = build(() => {
    Object.assign(made, { a: box('kubelet'), b: box('web', { as: 'good' }) });
    made.pod = row(made.b, { label: 'pod' });
    made.line = link(made.a, made.b);
    show(row(made.a, made.pod), made.line);
    say`One ${() => act(made)}two ${LINE}`;
    say`One ${() => made.a.as('word')}two ${LINE}`;
  });
  same(problemsOf(made.film), []);
  return { ...made, t: cueAt(made.film, 0, 'two') };
}

const ends = (b) => b.set({ state: 'ghost' });

test('begin anew: what one function ends and brings back is an outline for a moment first', () => {
  const ways = {
    reset: ({ b }) => b.reset(),
    'state null': ({ b }) => b.set({ sub: 'new', state: null }),
    'another state': ({ b }) => b.set({ state: 'busy' }),
  };
  for (const [name, again] of Object.entries(ways)) {
    const { film, b, t } = filmOf((made) => {
      ends(made.b);
      again(made);
    });
    same(propAt(film, b, 'state', t + 0.9), 'ghost', name);
    same(propAt(film, b, 'sub', t + 0.9) ?? null, null, `${name}: its new words come too early`);
    ok(propAt(film, b, 'state', t + 1.5) !== 'ghost', `${name}: it does not come back`);
  }
});

test('begin anew: a later word finds it as it is, and nothing waits', () => {
  const { film, b } = filmOf(({ b }) => ends(b));
  same(propAt(film, b, 'state', film.duration), 'ghost');
  const made = {};
  made.film = build(() => {
    made.b = box('web');
    show(made.b);
    say`One ${() => ends(made.b)}two ${LINE}`;
    say`One ${() => made.b.reset()}two ${LINE}`;
  });
  same(propAt(made.film, made.b, 'state', cueAt(made.film, 1, 'two') + 0.45) ?? null, null);
});

test('begin anew: it comes into its outline in its new colour, and fills it', () => {
  const { film, b, t } = filmOf(({ b }) => {
    ends(b);
    b.reset();
    b.as('word');
  });
  const faceAt = (time) => drawnFor(film, b, time).filter(({ fill }) => fill === 'yellow');
  const { w } = placeAt(film, b, t);
  const [early, late] = [t + 1.1, t + 1.6].map((time) => faceAt(time).at(-1));
  ok(early.x1 - early.x0 < 0.97 * w, 'it does not grow');
  near(late.x1 - late.x0, w, 1);
});

test('begin anew: a new part in the place of what was struck waits as well, and is not what struck it', () => {
  let fresh;
  let kill;
  const { film, b } = filmOf(({ line, b, pod }) => {
    fresh = box('web-2');
    kill = line.send('kill');
    ends(b);
    pod.swap(b, fresh);
  });
  const [, lands] = journeyOf(kill);
  same(kill.meets.how, 'strikes');
  same(placeAt(film, fresh, lands + 0.9).here, 0);
  same(placeAt(film, b, lands + 0.9).here, 1);
  same(placeAt(film, fresh, lands + 2).here, 1);
});

test('begin anew: the flow goes on to the new part in the place of the ended one', () => {
  for (const isLater of [false, true]) {
    const made = {};
    const swap = () => made.pod.swap(made.web, made.fresh);
    made.film = build(() => {
      Object.assign(made, { clients: box('clients'), web: box('web'), fresh: box('web-2') });
      made.pod = row(made.web, { label: 'pod' });
      made.asks = link(made.clients, made.web);
      show(row(made.clients, made.pod), made.asks);
      made.asks.flow(3, { as: 'good', served: 1 });
      say`One two three ${() => {
        ends(made.web);
        if (!isLater) swap();
      }}four ${LINE}`;
      say`One two three ${() => isLater && swap()}four ${LINE}`;
      say`One ${() => made.asks.flow(2)}two ${LINE}`;
    });
    const lines = made.film.overlays.filter((line) => line.ends.includes(made.fresh));
    same(lines.length, 1);
    ok(made.film.at(made.film.duration, () => lines[0].served) > 3, 'nobody comes');
  }
});
