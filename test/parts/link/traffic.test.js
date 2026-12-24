// Traffic along a link while other things happen: link.flow(rate, { served }).
import { test } from 'node:test';
import { all, box, link, number, remove, row, say, show } from 'onword';
import { near, ok, same } from '../../support/assert.js';
import { build, everyProblem, problemsOf, refusalsOf } from '../../support/build.js';
import {
  cueAt,
  drawnFor,
  journeyOf,
  placeAt,
  propAt,
  right,
  wordsAt,
} from '../../support/probe.js';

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

/** The colours of the marks on the link at t. */
const huesAt = (made, t) => [...new Set(marksAt(made, t).map(({ fill }) => fill))];
const middlesAt = (made, t) => marksAt(made, t).map(({ x0, x1 }) => Math.round((x0 + x1) / 2));

/** `ends` ends the part b at a word; `after` runs in the same function. */
function ended(ends, after = () => {}) {
  const made = traffic(({ asks, b }) => {
    asks.flow(3, { as: 'good', served: 1 });
    say`One two three four five ${() => {
      ends(b);
      after(asks, b);
    }}six ${LINE}`;
    say`One two ${LINE}`;
  });
  return { ...made, over: cueAt(made.film, 0, 'six') };
}

test('traffic: when a part is ended all that is on its way stops in that frame, turns red and goes', () => {
  const ways = {
    ghost: (b) => b.set({ state: 'ghost' }),
    no: (b) => b.set({ state: 'no' }),
    out: (b) => b.out(),
  };
  for (const [name, ends] of Object.entries(ways)) {
    const made = ended(ends);
    const { over } = made;
    ok(waitingAt(made, over - 0.1) > 3, `${name}: no line`);
    same(huesAt(made, over - 0.02), ['green'], name);
    same(huesAt(made, over + 0.02), ['red'], name);
    same(middlesAt(made, over + 0.02), middlesAt(made, over + 0.45), `${name}: they go on`);
    same(waitingAt(made, over + 0.02), 0, name);
    const goes = marksAt(made, over + 0.7).map(({ alpha }) => alpha);
    ok(goes[0] > goes.at(-1), `${name}: the nearest does not go first`);
    same(
      [over + 1.1, over + 3, made.film.duration].map((t) => marksAt(made, t).length),
      [0, 0, 0],
      `${name}: somebody goes on sending`,
    );
  }
});

test('traffic: what is taken out of the picture takes nothing in, and its line goes with it', () => {
  const made = ended((b) => remove(b));
  same(huesAt(made, made.over + 0.05), ['red']);
  same(marksAt(made, made.over + 0.6), []);
});

test('traffic: when somebody is there again the flow takes up again, at a line that is empty', () => {
  const ways = {
    reset: (_, b) => b.reset(),
    state: (_, b) => b.set({ state: null, sub: 'new' }),
    back: (_, b) => b.back(),
  };
  for (const [name, again] of Object.entries(ways)) {
    const made = ended((b) => (name === 'back' ? b.out() : b.set({ state: 'ghost' })), again);
    const { film, b, over } = made;
    const [state, out] = ['state', 'out'].map((prop) => propAt(film, b, prop, over + 0.8));
    ok(state === 'ghost' || out === 1, `${name}: nobody sees that it was ended`);
    same(marksAt(made, over + 1.05).length <= 1, true, `${name}: some are left`);
    same(huesAt(made, over + 2.5), ['green'], name);
    ok(waitingAt(made, film.duration) > 3, `${name}: no line grows`);
  }
});

test('traffic: who goes on sending to what is ended is refused at its side, one after the other', () => {
  const made = ended(
    (b) => b.set({ state: 'ghost' }),
    (asks) => asks.flow({ refused: true }),
  );
  const { film, asks, b, over } = made;
  const door = placeAt(film, b, over).x;
  same(marksAt(made, over + 0.93), [], 'the blow is not seen alone');
  const until = Array.from({ length: 200 }, (_, i) => over + 1 + i / 50).filter(
    (t) => t < film.duration,
  );
  const reds = until.flatMap((t) => marksAt(made, t).filter(({ fill }) => fill === 'red'));
  ok(reds.length > 20, 'none is refused');
  ok(Math.max(...reds.map(({ x1 }) => x1)) <= door, 'one goes in');
  ok(Math.max(...reds.map(({ x1 }) => x1)) > door - 12, 'they are refused on their way');
  same(waitingAt(made, film.duration), 0);
  ok(
    film.at(film.duration, () => asks.lost) > film.at(over + 1, () => asks.lost),
    'nobody counts them',
  );
});

test('traffic: they are refused until a later word brings somebody back', () => {
  const end = (b) => b.set({ state: 'ghost' });
  const starting = ended(end, (asks, b) => {
    b.reset();
    asks.flow({ refused: true });
  });
  const lost = ({ film, asks }, t) => film.at(t, () => asks.lost);
  const served = ({ film, asks }, t) => film.at(t, () => asks.served);
  const { duration } = starting.film;
  same(served(starting, duration), served(starting, starting.over));
  ok(lost(starting, duration) > lost(starting, starting.over + 1), 'the new one takes them in');

  const made = traffic(({ asks, b }) => {
    asks.flow(3, { served: 6 });
    say`One two three ${() => {
      end(b);
      asks.flow({ refused: true });
    }}four ${LINE}`;
    say`One two three ${() => b.reset()}four ${LINE}`;
  });
  const back = cueAt(made.film, 1, 'four');
  ok(lost(made, back) > 3, 'none is refused');
  ok(served(made, made.film.duration) > served(made, back) + 3, 'none goes in');
  same(lost(made, made.film.duration), lost(made, back + 0.1));
});

test('traffic: who is refused by one that is there goes in again after refused: false', () => {
  const made = traffic(({ asks }) => {
    asks.flow(3, { size: 'm', refused: true });
    say`One ${() => asks.flow({ refused: false })}two ${LINE}`;
  });
  const turn = cueAt(made.film, 0, 'two');
  const [lost, served] = [
    (t) => made.film.at(t, () => made.asks.lost),
    (t) => made.film.at(t, () => made.asks.served),
  ];
  ok(lost(turn) > 0, 'none was refused');
  same(served(turn), 0);
  same(lost(made.film.duration), lost(turn + 0.1));
  ok(served(made.film.duration) > 5, 'none goes in');
});

test('traffic: each that set out is on its way, waits, was taken or was lost', () => {
  const made = ended(
    (b) => b.set({ state: 'ghost' }),
    (_, b) => b.reset(),
  );
  const { film, asks, over } = made;
  const counts = (t) =>
    film.at(t, () => ({ served: asks.served, lost: asks.lost, waiting: asks.waiting }));
  const [before, after, end] = [over - 0.02, over + 0.02, film.duration].map(counts);
  same(before.lost, 0);
  ok(after.lost >= before.waiting && before.waiting > 3, JSON.stringify([before, after]));
  ok(after.served <= before.served, 'one that was half in counts as taken');
  same(end.lost, after.lost);
  ok(end.served > after.served, 'nobody works any more');
});

test('traffic: at a part that is struck all that is on its way stands as long as the blow, in its colour', () => {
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
      kill = tells.send('kill', { as: 'bad' });
      web.set({ state: 'ghost' });
    }}fourteen fifteen sixteen seventeen eighteen.`;
  });
  const [, lands] = journeyOf(kill);
  const waiting = (t) => film.at(t, () => requests.waiting);
  ok(waiting(lands - 0.02) >= 3, `${waiting(lands - 0.02)} wait`);
  same(waiting(lands + 0.02), 0);
  const made = { film, asks: requests };
  const faces = (t) => drawnFor(film, web, t).filter(({ fill }) => fill === 'red').length;
  same(
    [lands - 0.02, lands + 0.02, lands + 0.45, lands + 0.9].map((t) => faces(t) > 0),
    [false, true, true, false],
  );
  same(
    [lands + 0.02, lands + 0.45].map((t) => huesAt(made, t)),
    [['red'], ['red']],
  );
  same(marksAt(made, lands + 1.1), []);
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

test('traffic: a flow that begins at a part that is ended is told', () => {
  const told = (options) =>
    everyProblem(
      ended(
        (b) => b.set({ state: 'ghost' }),
        (asks) => asks.flow(2, options),
      ).film,
    ).join('\n');
  ok(
    /nothing goes on the line from "a" to "b" from .* s on: "b" is ended/.test(told({})),
    told({}),
  );
  ok(!/nothing goes on the line/.test(told({ refused: true })), told({ refused: true }));
  const stops = everyProblem(ended((b) => b.set({ state: 'ghost' })).film).join();
  ok(!/nothing goes on the line/.test(stops), 'one that ends by itself is told');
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
