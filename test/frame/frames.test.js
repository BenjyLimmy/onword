// Things that go into another frame or layout, or get a new one: they are seen all the way,
// and the frames keep round what is in them.
import { test } from 'node:test';
import { box, cells, col, row, say, show } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import {
  distance,
  expectAlwaysSeen,
  expectInsideFrames,
  expectNoJump,
} from '../support/movement.js';
import { cueAt, momentsBetween, placeAt, wordStart } from '../support/probe.js';

const expectSmoothTravel = (film, ...boxes) => {
  for (const one of boxes) {
    expectAlwaysSeen(film, one);
    expectNoJump(film, one);
  }
};

const boxesNamed = (...names) => names.map((name) => box(name));

test('travel: a part goes into a frame that is new in the second picture and is seen all the way', () => {
  let web;
  let api;
  const film = build(() => {
    [web, api] = boxesNamed('web', 'api');
    const fresh = box('new');
    show(row(web, api));
    say`One two ${() => show(row(fresh, col(web, row(api), { label: 'node' })))}three four five six seven eight.`;
  });

  expectSmoothTravel(film, web, api);
  const ways = [web, api].map((one) =>
    distance(placeAt(film, one, 0), placeAt(film, one, film.duration)),
  );
  ok(Math.max(...ways) > 100, 'nothing travelled');
  same(problemsOf(film), []);
});

test('travel: taken out of one layout and put into another that comes in the same function', () => {
  let web;
  let api;
  const film = build(() => {
    [web, api] = boxesNamed('web', 'api');
    const spot = row(web);
    const cards = row(api, spot);
    const container = col({ label: 'container' });
    show(cards);
    say`One two ${() => {
      spot.remove(web);
      container.add(web);
      cards.swap(spot, container);
    }}three four five six seven eight.`;
  });

  expectSmoothTravel(film, web, api);
  same(problemsOf(film), []);
});

test('travel: swap(old, fresh) where fresh holds what stands in old', () => {
  let heap;
  let web;
  let log;
  const film = build(() => {
    [heap, web, log] = boxesNamed('heap', 'web', 'log');
    const inColumn = col(heap, web);
    let inRow;
    const pod = row(inColumn, { label: 'pod' });
    show(pod);
    say`One two ${() => {
      inRow = row(heap, web, log);
      pod.swap(inColumn, inRow);
    }}three four five six seven eight ${() => pod.swap(inRow, inColumn)}nine ten eleven twelve.`;
  });

  expectSmoothTravel(film, heap, web);
  const swappedBack = cueAt(film, 0, 'eight');
  ok(
    Math.abs(placeAt(film, heap, swappedBack).y - placeAt(film, web, swappedBack).y) < 1,
    'not in a row',
  );
  near(placeAt(film, log, swappedBack).here, 1);

  const end = film.duration;
  ok(placeAt(film, heap, end).y < placeAt(film, web, end).y - 50, 'not back in a column');
  near(placeAt(film, log, end).here, 0);
  same(problemsOf(film), []);
});

test('travel: add the new layout, then remove the old one, or the other way round', () => {
  const addThenRemove = (pod, old, fresh) => {
    pod.add(fresh);
    pod.remove(old);
  };
  const removeThenAdd = (pod, old, fresh) => {
    pod.remove(old);
    pod.add(fresh);
  };

  for (const exchange of [addThenRemove, removeThenAdd]) {
    let heap;
    let web;
    const film = build(() => {
      [heap, web] = boxesNamed('heap', 'web');
      const old = col(heap, web);
      const pod = row(old, { label: 'pod' });
      show(pod);
      say`One two ${() => exchange(pod, old, row(heap, web))}three four five six seven eight.`;
    });

    expectSmoothTravel(film, heap, web);
    same(problemsOf(film), []);
  }
});

test('travel: what stands elsewhere in the picture goes into a layout that comes, and its neighbours close up', () => {
  let left;
  let right;
  let moved;
  const film = build(() => {
    const [a, b, c] = boxesNamed('a', 'b', 'c');
    moved = b;
    left = col(a, b, { label: 'left' });
    right = col(c, { label: 'right' });
    show(row(left, right));
    say`One two ${() => right.add(row(b, { label: 'inner' }))}three four five six seven eight.`;
  });

  expectSmoothTravel(film, moved);
  same(
    left.kids.map((kid) => kid.text),
    ['a'],
  );
  ok(
    placeAt(film, moved, film.duration).x > placeAt(film, right, film.duration).x,
    'it is not in the frame at the right',
  );
  same(problemsOf(film), []);
});

test('travel: a thing gets a frame of its own, or company, in its place: only the frame and the company fade in', () => {
  let web;
  let api;
  let heap;
  let container;
  const film = build(() => {
    [web, api, heap] = boxesNamed('web', 'api', 'heap');
    const pods = row(api, web);
    container = col({ label: 'container' });
    show(row(pods, { label: 'node' }));
    say`One two ${() => {
      pods.remove(web);
      container.add(web);
      pods.add(container);
    }}three four five six seven eight ${() => container.swap(web, row(web, heap))}nine ten eleven twelve thirteen.`;
  });

  expectSmoothTravel(film, web, api);
  for (const fresh of [container, heap]) {
    let last = 0;
    for (const t of momentsBetween(0, film.duration)) {
      const { here } = placeAt(film, fresh, t);
      ok(here >= last - 0.001, `${fresh.title} is there and goes again at ${t.toFixed(2)}`);
      ok(here - last < 0.3, `${fresh.title} pops up at ${t.toFixed(2)}`);
      last = here;
    }
    near(last, 1);
  }
  expectInsideFrames(film);
  same(problemsOf(film), []);
});

test('travel: what was removed long ago comes back inside a new layout', () => {
  let a;
  const film = build(() => {
    a = box('a');
    const cards = row(box('b'), a);
    show(cards);
    say`One ${() => cards.remove(a)}two three four five six seven ${() => cards.add(col(a, { label: 'x' }))}eight nine ten eleven.`;
  });

  near(placeAt(film, a, wordStart(film, 0, 'seven')).here, 0, 0.01);
  near(placeAt(film, a, film.duration).here, 1);
  same(problemsOf(film), []);
});

test('travel: what stands in a frame never leaves it while the frame goes to another place in the next picture', () => {
  let api;
  const film = build(() => {
    const heap = cells(60);
    api = box('api');
    const node = col(heap, api, { label: 'node' });
    show(row(node));
    const others = col(box('shop', { size: 'l' }), box('x'), box('y'));
    say`One two ${() => show(row(others, node))}three four five six seven eight nine ten.`;
  });

  expectInsideFrames(film);
  expectNoJump(film, api);
  same(problemsOf(film), []);
});

test('travel: a thing goes from one frame to another; both frames keep round what is in them', () => {
  let moved;
  const film = build(() => {
    const [a, b, c] = boxesNamed('a', 'b', 'c');
    moved = b;
    const left = col(a, b, { label: 'left' });
    const right = col(c, { label: 'right' });
    show(row(left, right));
    say`One two ${() => {
      left.remove(b);
      right.add(b);
    }}three four five six seven eight.`;
  });

  expectInsideFrames(film);
  expectAlwaysSeen(film, moved);
  same(problemsOf(film), []);
});
