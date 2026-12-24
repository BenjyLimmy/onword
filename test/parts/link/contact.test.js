// What a message does with the thing to which it comes, and that thing with it.
import { test } from 'node:test';
import { add, box, cells, col, custom, link, list, remove, row, say, show } from 'onword';
import { propertyText } from '../../../src/check/property-text.js';
import { inspect } from '../../../src/draw/index.js';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { seenAt } from '../../support/links.js';
import {
  cueAt,
  drawnFor,
  journeyOf,
  middleX,
  middleY,
  placeAt,
  propAt,
  right,
} from '../../support/probe.js';

/** Two things with a line between them, and what a function does with them. */
function filmOf(act, receiver = () => box('web', { as: 'good', sub: 'runs' })) {
  const made = {};
  made.film = build(() => {
    made.a = box('kubelet');
    made.b = receiver();
    made.line = link(made.a, made.b);
    show(row(made.a, made.b), made.line);
    say`One two ${() => {
      made.sent = act(made);
    }}three four five six seven eight nine ten eleven.`;
  });
  same(problemsOf(made.film), []);
  made.lands = journeyOf([made.sent].flat()[0])[1];
  return made;
}

const turnsAt = (node, name) => {
  const { t, d } = node.tracks[name].keys.at(-1);
  return { t, d };
};

test('contact: what ends the receiver strikes it: it comes faster and faster, stays where it struck, and the receiver is another in that moment', () => {
  const ends = {
    'goes out': ({ b }) => b.set({ state: 'ghost', sub: 'killed' }),
    fails: ({ b }) => b.set({ state: 'no' }),
    'no longer counts': ({ b }) => b.out(),
  };
  for (const [name, end] of Object.entries(ends)) {
    const { film, b, sent, lands } = filmOf((made) => {
      const message = made.line.send('kill');
      end(made);
      return message;
    });
    same(sent.meets.how, 'strikes', name);
    const front = placeAt(film, b, lands).x;
    for (const u of [0.01, 0.2, 0.45]) {
      near(right(placeAt(film, sent, lands + u)), front, 1, `${name}: it stands ${u} s later`);
      near(seenAt(film, sent, lands + u).share, 1, 0.01);
    }
    same(seenAt(film, sent, lands + 0.79).share, 0, 'and then it goes');
    const [before, last] = [0.2, 0.05].map((u) => middleX(placeAt(film, sent, lands - u)));
    const early =
      middleX(placeAt(film, sent, lands - 0.5)) - middleX(placeAt(film, sent, lands - 0.65));
    ok(last - before > early * 1.05, `${name}: not faster at its end`);
    const looks = () =>
      JSON.stringify(['state', 'out', 'as'].map((prop) => propAt(film, b, prop, at)));
    let at = lands - 0.02;
    const alive = looks();
    at = lands + 0.09;
    const struck = looks();
    ok(alive !== struck, `${name}: it is as before`);
    ok(!struck.includes('red'), `${name}: a blow without a colour says that it fails`);
  }
});

test('contact: a blow in red makes its receiver red as long as it stands, and then only an outline is left', () => {
  for (const end of [(b) => b.set({ state: 'ghost' }), (b) => b.out()]) {
    const { film, b, lands } = filmOf(({ line, b }) => {
      const message = line.send('kill', { as: 'bad' });
      end(b);
      return message;
    });
    const looksAt = (u) => ['state', 'out', 'as'].map((name) => propAt(film, b, name, lands + u));
    const alive = looksAt(-0.02);
    same(looksAt(0.02), alive.with(2, 'red'));
    same(looksAt(0.45), alive.with(2, 'red'));
    const [state, out, as] = looksAt(1);
    ok(state === 'ghost' || out === 1, 'it is still there');
    same(as, 'green');
    ok(
      /outline|out/.test(propertyText(film, b, { t: lands, d: 0.08 })),
      'the check does not say it',
    );
  }
});

test('contact: what only asks or tells goes in behind the side, and the receiver changes as softly as ever', () => {
  const { film, b, sent, lands } = filmOf(({ line, b }) => {
    const message = line.send('ok?');
    b.set({ state: 'busy' });
    return message;
  });
  same(sent.meets.how, 'goes in');
  const { t, d } = turnsAt(b, 'state');
  near(t, lands, 0.001);
  near(d, 0.42, 0.001);
  ok(right(placeAt(film, sent, lands + 0.2)) > placeAt(film, b, lands).x + 30, 'it stops');
  ok(seenAt(film, sent, lands + 0.1).share > 0.9, 'it goes pale');
  same(seenAt(film, sent, lands + 0.45).share, 0);
});

test('contact: a part that goes and another that comes in its place is an exchange, and no blow', () => {
  const { sent } = filmOf(
    ({ line, b }) => {
      const message = line.send('new');
      b.kids[1].set({ state: 'ghost' });
      b.kids[0].set({ state: null });
      return message;
    },
    () => row(box('one', { state: 'ghost' }), box('two'), { label: 'node' }),
  );
  ok(sent.meets.how !== 'strikes', sent.meets.how);
});

test('contact: it turns into the words that it brings', () => {
  const { film, b, sent, lands } = filmOf(({ line, b }) => {
    const message = line.send('SIGTERM');
    b.set({ sub: 'got SIGTERM' });
    return message;
  });
  same(sent.meets.how, 'becomes');
  const line = inspect(film.frame(lands + 1)).find(({ text }) => text === 'got SIGTERM');
  const pen = film.pen();
  const share = pen.measure('SIGTERM', { size: 's' }) / pen.measure('got SIGTERM', { size: 's' });
  const late = placeAt(film, sent, lands + 0.79);
  near(middleX(late), line.x1 - ((line.x1 - line.x0) * share) / 2, 6); // on the word, not on the line
  near(middleY(late), (line.y0 + line.y1) / 2, 14);
  ok(late.x > placeAt(film, b, lands).x, 'it is over its side');
});

test('contact: it becomes the place that is filled in a frame, and is as large as that', () => {
  const { film, b, sent, lands } = filmOf(
    ({ line, b }) => {
      const message = line.send('start the program');
      b.at(2).fill();
      return message;
    },
    () => cells(4).empty(),
  );
  const cell = placeAt(film, b.at(2), lands);
  const late = placeAt(film, sent, lands + 0.79);
  same(sent.meets.how, 'becomes');
  near(middleX(late), middleX(cell), 16);
  ok(late.w < placeAt(film, sent, lands).w * 0.6, 'it keeps its size on a small place');
});

test('contact: what is added to the receiver comes out of the message, whatever it is called', () => {
  let fresh;
  const { film, sent, lands } = filmOf(
    ({ line, b }) => {
      const message = line.send('create');
      fresh = b.add(box('web-2'));
      return message;
    },
    () => row(box('web-1'), { label: 'node' }),
  );
  same(film.flights.length, 1);
  ok(film.flights[0].from === sent && film.flights[0].to === fresh, 'it comes from elsewhere');
  near(film.flights[0].t, lands, 0.001, 'it waits');
});

test('contact: what comes in beside the receiver is not made of the message', () => {
  const { film } = filmOf(({ line }) => {
    const message = line.send('tea');
    add(box('guest'));
    return message;
  });
  same(film.flights.length, 0);
});

test('contact: messages that come together each become one thing', () => {
  let ways;
  let queue;
  let sent;
  const film = build(() => {
    const clients = ['a', 'b', 'c'].map((name) => box(name));
    queue = list([], { capacity: 4 });
    ways = clients.map((client) => link(client, queue));
    show(row(col(...clients), queue), ...ways);
    say`One two ${() => {
      sent = ways.map((way) => way.send('again'));
      for (const _ of ways) queue.push('again');
    }}three four five six seven eight nine ten.`;
  });
  same(problemsOf(film), []);
  same(film.flights.length, 3);
  for (const [i, { from, to }] of film.flights.entries())
    ok(from === sent[i] && to === queue.kids[i], `flight ${i}`);
});

test('contact: a receiver that is taken away goes together with what struck it', () => {
  const { film, b, sent, lands } = filmOf(
    ({ line, b }) => {
      const message = line.send('delete');
      remove(b.kids[1]);
      return message;
    },
    () => row(box('one'), box('two'), { label: 'node' }),
  );
  same(sent.meets.how, 'strikes');
  same(seenAt(film, sent, lands + 0.3).share, 0);
  ok(b.kids.length === 1);
});

test('contact: one more of a crowd is there when the message that became it has come to its place', () => {
  const { film, b, sent } = filmOf(
    ({ line, b }) => {
      const message = line.send('4');
      b.to(4);
      return message;
    },
    () => cells(3),
  );
  const [{ from, to, t, d }] = film.flights;
  ok(from === sent && to === b.at(4), 'it becomes another one');
  near(placeAt(film, to, t + d).here, 1, 0.02, 'its place is empty: there is of it');
});

test('contact: what is told of the film knows how long a blow takes, and what it does', () => {
  const { film, b, lands } = filmOf(({ line, b }) => {
    const message = line.send('stop');
    b.set({ state: 'no', sub: 'stopped' });
    return message;
  });
  const effects = film.events.filter((e) => e.node === b && Math.abs(e.t - lands) < 0.01);
  same(effects.map((e) => propertyText(film, b, e)).sort(), ['gets a cross', 'has sub "stopped"']);
});

test('contact: the place of the words is no thing of the film until the author points at them', () => {
  const comings = ({ events }) => events.filter((e) => e.node?.def.pointsOnly);
  const sending = (words) =>
    build(() => {
      const [a, b] = [box('a'), box('b')];
      const line = link(a, b);
      show(row(a, b), line);
      say`One ${() => {
        line.send('image');
        b.set({ sub: 'new image' });
      }}two three four five six seven.`;
      say`Eight ${() => words && b.mark(words)}nine ten.`;
    });
  const alone = sending(null);
  ok(!alone.nodes.some(({ def }) => def.pointsOnly), 'it counts as a thing');
  same(comings(alone).length, 0);
  const marked = sending('image');
  same(marked.nodes.filter(({ def }) => def.pointsOnly).length, 1);
  const [coming] = comings(marked).filter(({ kind }) => kind === 'enter');
  near(coming.t, cueAt(marked, 1, 'nine'), 0.01); // when it is pointed at, not when the message came
});

/** A lamp drawn by the film, with a line to it or to its bulb. */
function lampFilm(act, options = {}, where = (lamp) => lamp) {
  const made = {};
  made.film = build(() => {
    made.a = box('you');
    made.b = custom({
      w: 300,
      h: 300,
      name: 'the lamp',
      state: { on: 1, level: 0 },
      places: { bulb: [20, 20, 120, 120] },
      draw(pen, s) {
        pen.rect(0, 0, 300, 300, { fill: s.on > 0.5 ? 'yellow' : 'sunk' });
      },
      ...options,
    });
    made.line = link(made.a, where(made.b));
    show(row(made.a, made.b), made.line);
    say`One two ${() => {
      made.sent = act(made);
    }}three four five six seven eight nine ten eleven.`;
  });
  made.lands = journeyOf([made.sent].flat()[0])[1];
  return made;
}

test('contact: a drawing says at which value of a state it is over, and is struck then', () => {
  const goesOut = ({ line, b }) => {
    const message = line.send('stone');
    b.to({ on: 0 });
    return message;
  };
  const isLit = ({ film, b }, t) => drawnFor(film, b, t).some(({ fill }) => fill === 'yellow');
  for (const where of [(lamp) => lamp, (lamp) => lamp.at('bulb')]) {
    const made = lampFilm(goesOut, { ends: { on: 0 } }, where);
    same(problemsOf(made.film), []);
    same(made.sent.meets.how, 'strikes');
    same(
      [-0.02, 0.12].map((u) => isLit(made, made.lands + u)),
      [true, false],
    );
    near(seenAt(made.film, made.sent, made.lands + 0.45).share, 1, 0.01);
  }
  same(lampFilm(goesOut).sent.meets.how, 'becomes', 'a state that is no end is struck');
  const slowly = lampFilm(
    ({ line, b }) => {
      const message = line.send('stone');
      b.to({ on: 0 }, { d: 1 });
      return message;
    },
    { ends: { on: 0 } },
  );
  near(turnsAt(slowly.b, 'on').d, 1, 0.001, 'its own seconds');
});

test('contact: what a message brings to a drawing begins in the moment in which it is there', () => {
  for (const where of [(lamp) => lamp, (lamp) => lamp.at('bulb')]) {
    const { film, b, sent, lands } = lampFilm(
      ({ line, b }) => {
        const message = line.send('more');
        b.to({ level: 1 });
        return message;
      },
      {},
      where,
    );
    same(problemsOf(film), []);
    same(sent.meets.how, 'becomes');
    same(propAt(film, b, 'level', lands), 0);
    ok(propAt(film, b, 'level', lands + 0.2) > 0.1, 'it begins too softly to be its effect');
  }
});

test('contact: traffic to a drawing that is over stops, and takes up again when it is not', () => {
  const made = {};
  made.film = build(() => {
    made.a = box('you');
    made.b = custom({
      w: 200,
      h: 200,
      state: { on: 1 },
      ends: { on: 0 },
      draw: (pen, s) => pen.rect(0, 0, 200, 200, { fill: 'blue', alpha: 0.2 + 0.8 * s.on }),
    });
    made.line = link(made.a, made.b);
    show(row(made.a, made.b), made.line);
    made.line.flow(3);
    say`One two ${() => made.b.to({ on: 0 })}three four five six seven eight.`;
    say`One two ${() => made.b.to({ on: 1 })}three four five six seven eight.`;
  });
  const { film, line } = made;
  const marks = (t) => drawnFor(film, line, t).filter(({ kind }) => kind === 'rect').length;
  const [over, back] = [0, 1].map((n) => cueAt(film, n, 'three'));
  ok(marks(over - 0.1) > 2);
  same(marks(back), 0);
  ok(marks(film.duration) > 2, 'nobody comes back');
});

test('contact: an end of a state that a drawing does not have is told', () => {
  const { film } = lampFilm(({ line }) => line.send('stone'), { ends: { of: 0 } });
  ok(/no state 'of' that could end it/.test(problemsOf(film).join()), problemsOf(film).join());
});
