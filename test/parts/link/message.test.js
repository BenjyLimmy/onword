// A message on a link: where it sets out, where it ends, and what stands there afterwards.
import { test } from 'node:test';
import { box, cells, col, link, list, row, say, show } from 'onword';
import { inspect } from '../../../src/draw/index.js';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { seenAt } from '../../support/links.js';
import {
  cueAt,
  journeyOf,
  middleX,
  middleY,
  momentsBetween,
  placeAt,
  right,
  sentOn,
} from '../../support/probe.js';

const SLACK_PX = 4;

/** Things that are only an outline: the first of `inner`, beside what else stands in the frame. */
const OUTLINES = {
  'a box that fills when the message comes': {
    inner: () => [box('orders', { state: 'ghost' })],
    onArrival: (orders) => orders.set({ state: 'ok' }),
  },
  'a heap of empty places': {
    inner: () => [cells(6, { columns: 3, size: 'm' }).empty(), box('web', { icon: 'cube' })],
    onArrival: () => {},
  },
};

test('send: to a frame it goes on to the piece in it that changes next, and not over what stands between', () => {
  const sendIntoFrame = (changing) => {
    let boxes;
    let sent;
    const film = build(() => {
      boxes = ['one', 'two', 'three'].map((name) => box(name));
      const node = col(...boxes, { label: 'node' });
      const sender = box('a');
      const line = link(sender, node);
      show(row(sender, node), line);
      say`One ${() => {
        sent = line.send('GO');
        boxes[changing]?.set({ state: 'ok' });
      }}two three four five six seven eight.`;
    });
    same(problemsOf(film), []);
    const [, arrival] = journeyOf(sent);
    return {
      aim: sent.aim,
      boxes,
      places: boxes.map((node) => placeAt(film, node, arrival)),
      end: placeAt(film, sent, arrival - 0.001),
    };
  };

  for (const i of [0, 1, 2]) {
    const { aim, boxes, places, end } = sendIntoFrame(i);
    ok(aim === boxes[i], 'the wrong piece');
    near(middleY(end), middleY(places[i]), places[i].h / 2 - 20, `piece ${i}`);
    const missing = places[i].x - right(end);
    ok(missing < SLACK_PX, `it ends ${Math.round(missing)} px before the piece`);
  }

  const { aim, places, end } = sendIntoFrame('none');
  ok(aim === null, 'nothing in it changes: it goes to the frame');
  ok(right(end) >= places[0].x - SLACK_PX, 'it stops at the frame, before the things in it');
});

test('message: to a thing that is only an outline, in a frame, it goes as far as its line: to the outline', () => {
  for (const [name, { inner, onArrival }] of Object.entries(OUTLINES)) {
    let outline;
    let pod;
    let sent;
    let answer;
    const film = build(() => {
      const service = box('Service');
      const things = inner();
      [outline] = things;
      pod = row(...things, { label: 'pod' });
      const line = link(service, outline);
      show(row(service, pod), line);
      say`One ${() => {
        sent = line.send('request');
        onArrival(outline);
        answer = line.reply('answer');
      }}two three four five six seven eight nine ten eleven twelve thirteen.`;
    });
    same(problemsOf(film), []);

    const last = journeyOf(sent)[1] - 0.001;
    near(right(placeAt(film, sent, last)), placeAt(film, outline, last).x, 3, `${name}: it ends`);

    const isWholeOnBorder = (t) => {
      const chip = placeAt(film, sent, t);
      const frame = placeAt(film, pod, t);
      return chip.k > 0.95 && chip.x < frame.x && right(chip) > frame.x;
    };
    ok(
      momentsBetween(...journeyOf(sent)).some(isWholeOnBorder),
      `${name}: over the border of the frame it has its full size`,
    );

    for (const message of [sent, answer])
      for (const t of momentsBetween(...journeyOf(message)))
        ok(
          seenAt(film, message, t).x1 <= placeAt(film, outline, t).x + 1.5,
          `${name}: "${message.text}" lies on it at ${t.toFixed(2)}`,
        );
  }
});

test('message: to a piece it lands on that very piece', () => {
  let heap;
  let line;
  const film = build(() => {
    const shop = box('shop');
    heap = cells(5);
    line = link(shop, heap.at(4));
    show(row(shop, heap), line);
    say`One ${() => line.send('x')}two three four five six seven.`;
  });

  const [, arrival] = journeyOf(sentOn(line));
  const landed = placeAt(film, sentOn(line), arrival + 0.45);
  const cell = placeAt(film, heap.at(4), arrival);
  near(middleX(landed), middleX(cell), 3);
  near(middleY(landed), middleY(cell), 3);
});

test('message: the words it brings are the item that stands there afterwards, without a stop on the way', () => {
  const waysToPut = [
    (items) => items.push('x'),
    (items) => items.to(['u', 'x']),
    (items) => items.at(1).to('x'),
  ];
  for (const put of waysToPut) {
    let line;
    const film = build(() => {
      const shop = box('shop');
      const items = list(['u'], { capacity: 3 });
      line = link(shop, items);
      show(row(shop, items), line);
      say`One ${() => {
        line.send('x');
        put(items);
      }}two three four five six seven eight nine ten.`;
    });

    const flights = film.flights.filter((flight) => flight.from === sentOn(line));
    same(flights.length, 1);
    const [, arrival] = journeyOf(sentOn(line));
    near(flights[0].t, arrival, 0.05, 'it waits:');
    same(problemsOf(film), []);
  }
});

test('messages one after the other on one line never lie on each other', () => {
  let line;
  build(() => {
    const shop = box('shop');
    const bank = box('bank');
    line = link(shop, bank);
    show(row(shop, bank), line);
    say`One ${() => {
      line.send('one');
      line.reply('two');
      line.send('three');
    }}two three four five six seven eight nine ten eleven twelve.`;
  });

  const [first, second, third] = [...line.ever].map(journeyOf);
  ok(
    second[0] >= first[1] - 0.001 && third[0] >= second[1] - 0.001,
    `one sets out before the other is there: ${JSON.stringify([first, second, third])}`,
  );
});

test('link: sent in one function over different links they leave together, over one link one after the other', () => {
  let first;
  let onOtherLink;
  let onSameLink;
  build(() => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
    const ab = link(a, b);
    const cb = link(c, b);
    show(row(a, b, c), ab, cb);
    say`one ${() => {
      first = ab.send('x');
      onOtherLink = cb.send('y');
      onSameLink = ab.send('z');
    }}two three four five six seven eight nine ten`;
  });

  const [start, arrival] = journeyOf(first);
  near(start, journeyOf(onOtherLink)[0], 0.001, 'together');
  ok(journeyOf(onSameLink)[0] >= arrival - 0.001, 'not one after the other');
});

test('link: a second part sent before the first has left is seen, and both leave', () => {
  let line;
  const film = build(() => {
    const a = box('a');
    const b = box('b');
    line = link(a, b);
    show(row(a, b), line);
    say`One two ${() => line.send(box('first'))}three ${() => line.send(box('second'))}four five six seven eight nine ten eleven twelve thirteen fourteen fifteen.`;
    say`One two three four five six seven eight nine ten.`;
  });

  const isOnLine = (message, t) => line.members.target(t).includes(message);
  const [first, second] = line.ever;
  ok(line.ever.size === 2, 'two were sent');
  const [arrivalOfFirst, arrivalOfSecond] = [first, second].map((message) => journeyOf(message)[1]);
  ok(
    placeAt(film, second, arrivalOfSecond).here > 0.9 && isOnLine(second, arrivalOfSecond),
    'the second is not seen',
  );
  ok(
    placeAt(film, first, arrivalOfFirst).here > 0.9 &&
      placeAt(film, first, arrivalOfSecond - 0.1).here < 0.01,
    'the first is not gone when the second arrives',
  );
  for (const [name, message] of Object.entries({ first, second }))
    ok(
      placeAt(film, message, film.duration).here < 0.01 && !isOnLine(message, film.duration),
      `the ${name} never leaves`,
    );
});

test('message: without a colour it is as light as a box, and a coloured one is heavier', () => {
  const film = build(
    () => {
      const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((name) => box(name));
      const lines = [link(a, b), link(c, d)];
      show(col(row(a, b), row(c, d)), ...lines);
      say`One ${() => {
        lines[0].send('plain');
        lines[1].send('red', { as: 'bad' });
      }}two three four five six seven eight.`;
    },
    { colours: { bad: 'red' } },
  );
  const items = inspect(film.frame(cueAt(film, 0, 'two') + 0.6));
  const wordsOf = (text) => items.find((item) => item.kind === 'text' && item.text === text);
  same(wordsOf('plain').fill, wordsOf('a').fill);
  ok(wordsOf('red').fill !== wordsOf('a').fill, 'the red one has the ink of a box');
});
