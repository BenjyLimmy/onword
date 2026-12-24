// Traffic along a link while other things happen: link.flow(rate, { served }).
import { test } from 'node:test';
import { all, box, link, number, row, say, show } from 'onword';
import { near, ok, same } from '../../support/assert.js';
import { build, everyProblem, problemsOf, refusalsOf } from '../../support/build.js';
import { cueAt, drawnFor, journeyOf, placeAt, right, wordsAt } from '../../support/probe.js';

const LINE = 'three four five six seven eight nine ten eleven twelve thirteen.'; // 4.4 s

/** Two boxes with a link between them; `body` gets the link and both. */
function traffic(body) {
  const made = {};
  made.film = build(() => {
    const [a, b] = [box('a'), box('b')];
    Object.assign(made, { a, b, asks: link(a, b) });
    show(row(a, b), made.asks);
    body(made);
  });
  return made;
}

/** The marks on the link at t, in px of the frame, from its beginning on. */
const marksAt = ({ film, asks }, t) =>
  drawnFor(film, asks, t)
    .filter(({ kind }) => kind === 'rect')
    .sort((p, q) => p.x0 - q.x0);
const seenAt = (made, t) => marksAt(made, t).map(({ alpha }) => alpha);

const waitingAt = ({ film, asks }, t) => film.at(t, () => asks.waiting);

test('traffic: the narration does not wait for it, and it makes no sound', () => {
  const make = (body) => traffic(body).film;
  const plain = make(({ b }) => {
    say`One ${() => b.as('good')}two ${LINE}`;
  });
  const busy = make(({ asks, b }) => {
    asks.flow(3);
    say`One ${() => {
      asks.flow(5);
      b.as('good');
    }}two ${LINE}`;
  });
  same(
    [busy.duration, busy.lines[0].start, busy.sounds.length],
    [plain.duration, plain.lines[0].start, plain.sounds.length],
  );
});

test('traffic: who takes fewer than come has a line, which grows and shrinks by itself', () => {
  const made = traffic(({ asks }) => {
    asks.flow(3, { served: 1 });
    say`One two ${LINE}`;
    say`One ${() => asks.flow({ served: 6 })}two ${LINE}`;
  });
  const turn = cueAt(made.film, 1, 'two');
  const [early, later] = [waitingAt(made, 1), waitingAt(made, 4)];
  ok(later - early >= 6, `at least two more each second: ${early}, then ${later}`);
  ok(waitingAt(made, turn + 1) < waitingAt(made, turn), 'it does not shrink');
  same(waitingAt(made, made.film.duration), 0);
  same(problemsOf(made.film), []);
});

test('traffic: nobody waits where all are taken, and .flow(0) lets those on their way arrive', () => {
  const made = traffic(({ asks }) => {
    asks.flow(2);
    say`One ${() => asks.flow(0)}two ${LINE}`;
  });
  const alike = traffic(({ asks }) => {
    asks.flow(2);
    say`One ${() => asks.flow(null)}two ${LINE}`;
  });
  same(marksAt(alike, alike.film.duration), []);
  same(waitingAt(made, 2), 0);
  const stops = cueAt(made.film, 0, 'two');
  const [onTheirWay, atTheEnd] = [stops + 0.9, made.film.duration].map(
    (t) => marksAt(made, t).length,
  );
  ok(onTheirWay > 0, 'they vanish');
  same(atTheEnd, 0);
});

test('traffic: at a part that is gone all that wait get lost, and so are those that come', () => {
  const made = traffic(({ asks, b }) => {
    asks.flow(4, { served: 1 });
    say`One two three four five ${() => b.out()}six ${LINE}`;
  });
  const gone = cueAt(made.film, 0, 'six');
  ok(waitingAt(made, gone - 0.1) > 5, 'no line');
  same(
    [gone + 0.5, made.film.duration].map((t) => waitingAt(made, t)),
    [0, 0],
  );
  ok(marksAt(made, made.film.duration - 1).length > 2, 'nobody comes any more');
});

test('traffic: at a part that is struck all that wait stand as long as the blow, and go with it', () => {
  let web;
  let requests;
  let kill;
  const film = build(() => {
    const [clients, kubelet] = [box('clients'), box('kubelet')];
    web = box('web');
    requests = link(clients, web);
    const tells = link(kubelet, web);
    show(row(clients, web, kubelet), requests, tells);
    requests.flow(2, { served: 0.5 });
    say`One two three four five six seven eight nine ten eleven twelve thirteen ${() => {
      kill = tells.send('kill');
      web.set({ state: 'ghost' });
    }}fourteen fifteen sixteen seventeen eighteen.`;
  });
  const [, lands] = journeyOf(kill);
  const waiting = (t) => film.at(t, () => requests.waiting);
  ok(waiting(lands - 0.02) >= 3, `${waiting(lands - 0.02)} wait`);
  same(waiting(lands + 0.02), 0);
  const seen = (u) => marksAt({ film, asks: requests }, lands + u).length;
  ok(seen(0.4) >= 3, 'they are gone before the blow is over');
  ok(seen(0.8) <= 2, `${seen(0.8)} are left`);
});

test('traffic: at a cut line they get lost before the gap, and go on once it is mended', () => {
  const made = traffic(({ asks }) => {
    asks.flow(4);
    say`One ${() => asks.cut()}two ${LINE}`;
    say`One ${() => asks.mend()}two ${LINE}`;
  });
  const [cut, mended] = [cueAt(made.film, 0, 'two'), cueAt(made.film, 1, 'two')];
  const [whole, half, again] = [cut - 0.1, mended - 0.1, made.film.duration].map(
    (t) => marksAt(made, t).length,
  );
  ok(half > 0 && half <= whole / 2 + 1, `${whole} on the whole line, ${half} on the cut one`);
  ok(again >= whole - 1, `${again} on the mended one, ${whole} before`);
});

test('traffic: a number can say how many wait', () => {
  let count;
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    const asks = link(a, b);
    count = number(() => asks.waiting);
    show(row(a, b, count), asks);
    asks.flow(4, { served: 1 });
    say`One two ${LINE}`;
  });
  const shown = [0, 3].map((t) => Number(wordsAt(film, t).at(-1)));
  same(shown[0], 0);
  ok(shown[1] > 5, `it says ${shown[1]}`);
});

test('traffic: it makes way for a message on the same line', () => {
  const made = traffic(({ asks }) => {
    asks.flow(3);
    say`One ${() => asks.send('hello')}two ${LINE}`;
  });
  const { t, d } = made.film.events.find((e) => e.kind === 'journey');
  const most = (time) => Math.max(...seenAt(made, time));
  ok(most(t - 0.1) > 0.9, 'nothing before it');
  ok(most(t + d / 2) < 0.3, `${most(t + d / 2)} of the marks is seen beside it`);
  ok(wordsAt(made.film, t + d / 2).includes('hello'), 'no message');
});

test('traffic: several links at once, and a link that was not shown comes for it and stays', () => {
  const film = build(() => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
    const links = [link(a, b), link(b, c)];
    show(row(a, b, c));
    say`One ${() => all(...links).flow(2)}two ${LINE}`;
    say`And on it goes.`;
  });
  same(
    film.overlays.map((line) => film.at(film.duration, () => film.presence(line))),
    [1, 1],
  );
});

test('traffic: a line that is longer than the link, too many a second, and a rate that is none are told', () => {
  const told = (...given) =>
    everyProblem(
      traffic(({ asks }) => {
        asks.flow(...given);
        for (let i = 0; i < 4; i++) say`One two ${LINE}`;
      }).film,
    ).join('\n');
  ok(/\d+ wait on the line from "a" to "b" at .* room for \d+/.test(told(6, { served: 1 })));
  ok(/more than 8 a second/.test(told(20)), told(20));
  ok(/takes how many set out in a second/.test(told('many')), told('many'));
});

test('traffic: it is something to look at for a while, and no way to talk over a still picture', () => {
  const lines = (count) =>
    refusalsOf(
      traffic(({ asks }) => {
        asks.flow(2);
        for (let i = 0; i < count; i++) say`One two ${LINE}`;
      }).film,
    );
  same(lines(2), []);
  ok(/nothing changes but what goes on by itself in/.test(lines(5)[0]), lines(5)[0]);
});

/** All that matters of the marks in a stretch of the film: how near the last one comes to the border of `b`, and how wide the marks are. */
function atTheBorder(made, from, to) {
  const looks = Array.from({ length: Math.round((to - from) * 50) }, (_, i) => from + i / 50);
  return looks.map((t) => {
    const last = marksAt(made, t).at(-1);
    return { gap: placeAt(made.film, made.b, t).x - last.x1, wide: last.x1 - last.x0 };
  });
}

test('traffic: one that is taken in goes over the border of the thing, and is cut off there', () => {
  for (const options of [{ served: 1 }, { size: 's' }]) {
    const made = traffic(({ asks }) => {
      asks.flow(2, options);
      say`One two ${LINE}`;
    });
    const looks = atTheBorder(made, 2, 4);
    const whole = Math.max(...looks.map(({ wide }) => wide));
    near(
      Math.min(...looks.map(({ gap }) => gap)),
      0,
      1.5,
      'it stops before the border, or goes over it',
    );
    ok(Math.min(...looks.map(({ wide }) => wide)) < whole / 3, 'it vanishes as a whole');
  }
});

test('traffic: where it is served the marks are large and stand close on a road, else they are small', () => {
  const widthOf = (...given) => {
    const made = traffic(({ asks }) => {
      asks.flow(...given);
      say`One two ${LINE}`;
    });
    const { k } = placeAt(made.film, made.asks, 4);
    const marks = marksAt(made, 4);
    const road = drawnFor(made.film, made.asks, 4).find(({ kind }) => kind !== 'rect');
    const waiting = marks.slice(-3);
    return {
      px: Math.round((marks.at(-2).x1 - marks.at(-2).x0) / (k ?? 1)),
      apart: Math.round((waiting[2].x0 - waiting[1].x0) / (k ?? 1)),
      isRoad: road.width > 50,
    };
  };
  same(widthOf(3, { served: 1 }), { px: 40, apart: 47, isRoad: true });
  same(widthOf(2).px, 22);
  same(widthOf(2).isRoad, false);
  same([widthOf(2, { size: 'l' }).px, widthOf(3, { served: 1, size: 's' }).px], [56, 22]);
});

test('traffic: a road reaches from the border of the one thing to that of the other', () => {
  const made = traffic(({ asks }) => {
    asks.flow(3, { served: 1 });
    say`One two ${LINE}`;
  });
  const road = drawnFor(made.film, made.asks, 3).filter(({ kind }) => kind !== 'rect');
  const [a, b] = [made.a, made.b].map((part) => placeAt(made.film, part, 3));
  near(Math.min(...road.map(({ x0 }) => x0)), right(a), 1.5, 'its beginning');
  near(Math.max(...road.map(({ x1 }) => x1)), b.x, 1.5, 'its end');
});
