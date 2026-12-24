// A message that does not arrive: refused at the door of its receiver, or lost on its way.
import { test } from 'node:test';
import { box, col, link, list, row, say, show } from 'onword';
import { story } from '../../../src/check/index.js';
import { inspect } from '../../../src/draw/index.js';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { lineAt } from '../../support/links.js';
import {
  bottom,
  journeyOf,
  middleX,
  middleY,
  momentsBetween,
  placeAt,
  right,
  sameBackwards,
} from '../../support/probe.js';
import { toldBy } from '../../support/told.js';

/** By then a message that failed is gone. */
const GONE_S = 0.8;
const REFUSED = { as: 'bad', refused: true };
const LOST = { as: 'bad', lost: true };

/** A film with one line between two boxes; `act(line, a, b)` at its second word. */
function filmOfLine(act, { between = row, labels = {} } = {}) {
  const made = {};
  made.film = build(() => {
    made.a = box('a');
    made.b = box('b');
    made.line = link(made.a, made.b, labels);
    show(between(made.a, made.b), made.line);
    say`One ${() => {
      made.sent = act(made.line, made.a, made.b);
    }}two three four five six seven eight nine ten.`;
    say`And one more sentence follows after it.`;
  });
  made.lands = journeyOf(made.sent)[1];
  return made;
}

/** What is drawn as a thick stroke in ink: the door. */
const doorAt = (film, t) =>
  inspect(film.frame(t)).find((x) => x.kind === 'path' && x.stroke === 'ink' && x.width === 12);

test('link: what is refused goes as far as the door, hits it, and falls off', () => {
  const { film, a, b, sent, lands } = filmOfLine((line) => line.send('x', REFUSED));
  const [from, to] = [placeAt(film, a, lands), placeAt(film, b, lands)];
  const hit = placeAt(film, sent, lands);
  near(right(hit), to.x, 14, 'it ends at the side of its receiver');
  near(middleY(hit), middleY(to), 4);

  const door = doorAt(film, lands);
  ok(door, 'there is no door');
  near((door.x0 + door.x1) / 2, to.x, 4, 'the door is at the side of the receiver');
  ok(door.y0 < hit.y && door.y1 > bottom(hit), 'the door is higher than the message');
  same(doorAt(film, lands - 0.6), undefined);
  same(doorAt(film, lands + GONE_S), undefined);

  const falling = placeAt(film, sent, lands + 0.4);
  ok(falling.y > hit.y + 20, 'it does not fall');
  ok(falling.x < hit.x - 20, 'it is not thrown back');
  for (const t of momentsBetween(lands, lands + GONE_S)) {
    const { x, here } = placeAt(film, sent, t);
    if (here) ok(x > right(from) && x + hit.w <= to.x, `it covers a box at ${t.toFixed(2)} s`);
  }
  ok(placeAt(film, sent, lands + GONE_S).here < 0.02, 'it is still there');
  same(problemsOf(film), []);
  sameBackwards(film);
});

test('link: what is lost falls off in the middle of a line that stays whole; the next arrives', () => {
  let next;
  const { film, line, a, b, sent, lands } = filmOfLine((asks) => {
    const lost = asks.send('x', LOST);
    next = asks.send('y');
    return lost;
  });
  const middle = (right(placeAt(film, a, 0)) + placeAt(film, b, 0).x) / 2;
  near(middleX(placeAt(film, sent, lands)), middle, 12);
  ok(placeAt(film, sent, lands + 0.4).y > placeAt(film, sent, lands).y + 20, 'it does not fall');
  same(doorAt(film, lands), undefined);
  same(lineAt(film, line, lands).broken, 0);
  const [setsOut, arrives] = journeyOf(next);
  ok(setsOut >= lands + 0.7, 'the next one sets out while it still falls');
  ok(
    right(placeAt(film, next, arrives - 0.001)) >= placeAt(film, b, 0).x - 6,
    'it does not arrive',
  );
  same(problemsOf(film), []);
  sameBackwards(film);
});

test('link: a reply is refused or lost at the other end in the same way', () => {
  const refused = filmOfLine((line) => line.reply('x', REFUSED));
  const { film, a, sent, lands } = refused;
  near(placeAt(film, sent, lands).x, right(placeAt(film, a, lands)), 14);
  ok(placeAt(film, sent, lands + 0.4).x > placeAt(film, sent, lands).x + 20, 'not thrown back');

  const lost = filmOfLine((line) => line.reply('x', LOST));
  const ends = [right(placeAt(lost.film, lost.a, 0)), placeAt(lost.film, lost.b, 0).x];
  near(middleX(placeAt(lost.film, lost.sent, lost.lands)), (ends[0] + ends[1]) / 2, 12);
});

test('link: on a line that runs down it lies on the door, and never falls into what is below', () => {
  for (const options of [REFUSED, LOST])
    for (const verb of ['send', 'reply']) {
      const labels = { label: 'asks' };
      const made = filmOfLine((line) => line[verb]('x', options), { between: col, labels });
      const { film, a, b, sent, lands } = made;
      for (const t of momentsBetween(lands, lands + GONE_S)) {
        const place = placeAt(film, sent, t);
        ok(bottom(place) <= placeAt(film, b, t).y + 1, `${verb}: it lies over the box below`);
        ok(place.y >= bottom(placeAt(film, a, t)) - 1, `${verb}: it lies over the box above`);
      }
      same(problemsOf(film), []);
    }
});

test('link: through a thing on to the next, it fails before the last one', () => {
  let chain;
  let refused;
  let lost;
  let things;
  const film = build(() => {
    things = [box('a'), box('b'), box('c')];
    chain = link(...things);
    show(row(...things), chain);
    say`One ${() => {
      refused = chain.send('x', REFUSED);
    }}two three four five six seven eight nine ten.`;
    say`One ${() => {
      lost = chain.reply('y', LOST);
    }}two three four five six seven eight nine ten.`;
  });
  const [a, b, c] = things.map((thing) => placeAt(film, thing, 0));
  near(right(placeAt(film, refused, journeyOf(refused)[1])), c.x, 14);
  near(middleX(placeAt(film, lost, journeyOf(lost)[1])), (right(a) + b.x) / 2, 12);
  same(problemsOf(film), []);
});

test('link: what the function does next begins when the message fails, as when it arrives', () => {
  const turnsAt = (options) => {
    const { film, b, sent, lands } = filmOfLine((line, _, receiver) => {
      const message = line.send('x', options);
      receiver.set({ state: 'no' });
      return message;
    });
    near(b.tracks.state.keys[0].t, journeyOf(sent)[1], 0.001);
    return { lands, words: film.lines.map((spoken) => spoken.start), long: film.duration };
  };
  const arrives = turnsAt({ as: 'bad' });
  const refused = turnsAt(REFUSED);
  near(refused.lands, arrives.lands, 0.3);
  same(refused.words, arrives.words, 'the lines are said at');
  same(turnsAt(LOST).words, arrives.words, 'the lines are said at');
});

test('link: the answer to what was refused comes after it; what is lost calls forth none', () => {
  const answered = (options) => {
    let asks;
    let answer;
    build(() => {
      const [a, b] = [box('a'), box('b')];
      const [there, back] = [link(a, b), link(b, a)];
      show(row(a, b), there, back);
      say`One ${() => {
        asks = there.send('x', options);
        answer = back.send('no');
      }}two three four five six seven eight nine ten.`;
    });
    return journeyOf(answer)[0] - journeyOf(asks)[1];
  };
  ok(answered(REFUSED) >= 0.7, 'the answer sets out before the message has fallen');
  ok(answered(LOST) < 0, 'the two do not leave together');
});

test('link: a list does not take in what was refused, and check tells who puts it there', () => {
  const pushes = (words, options, cut) => {
    let queue;
    const film = build(() => {
      const client = box('client');
      queue = list(['a'], { capacity: 3 });
      const asks = link(client, queue);
      show(row(client, queue), asks);
      say`One ${() => {
        if (cut) asks.cut();
        asks.send('b', options);
        queue.push(words);
      }}two three four five six seven eight nine ten.`;
    });
    return { film, took: film.flights.length + queue.kids.at(-1).homes.length - 1 };
  };
  const arrives = pushes('b', {});
  ok(arrives.took > 0, 'the message that arrives does not become the item');
  same(toldBy(arrives.film), []);

  const other = pushes('c', REFUSED);
  same([other.took, toldBy(other.film)], [0, []]);

  const refused = pushes('b', REFUSED);
  same(refused.took, 0);
  same(toldBy(refused.film), ['"b" was refused by list, and comes into list at the same moment']);
  same(toldBy(pushes('b', LOST).film), [
    '"b" never got to list, and comes into list at the same moment',
  ]);
  same(toldBy(pushes('b', {}, true).film).length, 1, 'over a line that is cut');
});

test('link: one message cannot be both, and nothing is refused beyond a cut', () => {
  const both = filmOfLine((line) => line.send('x', { refused: true, lost: true }));
  same(toldBy(both.film), ['a message cannot be refused when it is lost on the way']);

  const cut = filmOfLine((line) => {
    line.cut();
    return line.send('x', REFUSED);
  });
  same(toldBy(cut.film), [
    'a message cannot be refused when it is lost where link from "a" to "b" is cut',
  ]);
});

test('link: a line that comes only for the message stays until that has fallen', () => {
  let line;
  let sent;
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    line = link(a, b);
    show(row(a, b));
    say`One two three four five ${() => {
      sent = line.send('x', REFUSED);
    }}six.`;
    say`And one more sentence follows after it.`;
  });
  const fallen = journeyOf(sent)[1] + 0.7;
  ok(placeAt(film, line, fallen).here > 0.95, 'the line leaves before');
  same(placeAt(film, line, film.duration).here, 0);
});

test('link: a part is refused at the edge of a frame, and falls without its words', () => {
  let pod;
  let file;
  let asks;
  const film = build(() => {
    const client = box('client');
    file = box('file', { size: 's' });
    pod = col(box('web', { size: 's' }), box('db', { size: 's' }), { label: 'pod' });
    asks = link(client, pod);
    show(row(client, pod), asks);
    say`One ${() => asks.send(file, { refused: true })}two three four five six seven eight.`;
  });
  const [message] = asks.ever;
  const [, lands] = journeyOf(message);
  near(right(placeAt(film, file, lands)), placeAt(film, pod, lands).x, 14);
  const falling = placeAt(film, file, lands + 0.4);
  ok(falling.y > placeAt(film, file, lands).y + 20, 'it does not fall');
  ok(placeAt(film, file, lands + GONE_S).here < 0.02, 'it is still there');
  same(problemsOf(film), []);
  sameBackwards(film);
});

test('link: check tells how a message ended', () => {
  const told = (options) => story(filmOfLine((line) => line.send('x', options)).film)[0].told;
  same(told({}), '"x" goes from "a" to "b"');
  same(told(REFUSED), '"x" goes from "a" to "b" and is refused');
  same(told(LOST), '"x" goes from "a" to "b" and is lost');
});
