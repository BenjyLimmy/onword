// How large a message is on its way along a link, and what it never lies on.
import { test } from 'node:test';
import { box, cells, col, link, list, row, say, show, text } from 'onword';
import { inspect } from '../../../src/draw/index.js';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { overlapPx } from '../../support/places.js';
import {
  bottom,
  journeyOf,
  momentsBetween,
  placeAt,
  right,
  sentOn,
  textsAt,
} from '../../support/probe.js';

const STEP_S = 1 / 30;

/** A message as it is drawn at t: its place, and its word. Nothing while it is inside a thing. */
const chipAt = (film, message, t) => {
  const place = placeAt(film, message, t);
  const word = textsAt(film, t).find((item) => item.text === message.text);
  return word && place.here > 0.02 ? { ...place, word } : null;
};

/** Three boxes in a column, each with a line to one box. */
const threeToOne = () => {
  const senders = ['a', 'b', 'c'].map((name) => box(name, { size: 's' }));
  const server = box('server');
  const lines = senders.map((sender) => link(sender, server));
  show(row(col(...senders), server), ...lines);
  return lines;
};

test('message: it grows out of its sender, shrinks into its receiver, and has a lane three times its length', () => {
  let shop;
  let bank;
  let line;
  const film = build(() => {
    shop = box('shop');
    bank = box('bank');
    line = link(shop, bank);
    show(row(shop, bank), line);
    say`One ${() => line.send('hello')}two three four five six seven.`;
  });
  same(problemsOf(film), []);

  const message = sentOn(line);
  const [start, arrival] = journeyOf(message);
  const seconds = arrival - start;
  ok(seconds >= 0.9 && seconds <= 2, `it takes ${seconds} s`);

  const laneStart = right(placeAt(film, shop, start));
  const laneEnd = placeAt(film, bank, start).x;
  const first = placeAt(film, message, start + 0.001);
  near(first.x, laneStart, 1, 'it starts at');
  near(first.k, 0, 0.1);
  const last = placeAt(film, message, arrival - 0.001);
  near(right(last), laneEnd, 1, 'it ends at');
  near(last.k, 0, 0.1);

  const whole = placeAt(film, message, (start + arrival) / 2);
  ok(laneEnd - laneStart >= 2.9 * whole.w, 'a short lane');
  for (const t of momentsBetween(start, arrival, STEP_S)) {
    const chip = placeAt(film, message, t);
    if (chip.x > laneStart + 1 && right(chip) < laneEnd - 1)
      near(chip.k, whole.k, 0.001, 'its size');
  }
});

test('message: between two things closer together than it is long it is as large as there is room, and nothing hides a part of it', () => {
  let kubelet;
  let web;
  let sent;
  const film = build(() => {
    kubelet = box('kubelet');
    web = box('web');
    const line = link(kubelet, web, { from: 'right', to: 'left' });
    const others = ['y', 'z', 'u', 'v'].map((name) => box(name));
    show(row(box('x'), kubelet, web, ...others));
    say`One ${() => {
      sent = line.send('start the whole pod now');
    }}two three four five six seven eight.`;
  });

  const shares = momentsBetween(...journeyOf(sent)).map((t) => {
    const chip = placeAt(film, sent, t);
    const gapStart = right(placeAt(film, kubelet, t));
    const gapEnd = placeAt(film, web, t).x;
    ok(
      chip.x >= gapStart - 1.5 && right(chip) <= gapEnd + 1.5,
      `it lies on one of the two at ${t.toFixed(2)}`,
    );
    return chip.w / (gapEnd - gapStart);
  });
  const most = Math.max(...shares);
  ok(most > 0.6, `it takes ${most.toFixed(2)} of the room`);
});

test('message: out of a frame and into a box all of it can be seen from first to last, and it never lies on what it comes out of or goes into', () => {
  const insides = [
    () => [cells(6, { columns: 3 }), box('web', { icon: 'cube' })],
    () => [text('Ready'), box('web', { size: 's' })],
    () => [col(box('a', { size: 's' }), box('b', { size: 's' }))],
  ];
  const CHIP_MARGINS_PX = 48;

  for (const inside of insides) {
    let service;
    let request;
    let answer;
    const film = build(() => {
      service = box('Service');
      const pod = row(...inside(), { label: 'pod' });
      const line = link(service, pod);
      show(row(service, pod), line);
      say`One ${() => {
        request = line.send('request');
        answer = line.reply('answer');
      }}two three four five six seven eight nine ten eleven twelve thirteen.`;
    });
    same(problemsOf(film), []);

    let small = 0;
    let whole = 0;
    for (const message of [request, answer])
      for (const t of momentsBetween(...journeyOf(message))) {
        const chip = chipAt(film, message, t);
        if (!chip) continue;
        if (chip.k < 0.98) small += 1;
        else whole += 1;
        const which = `"${message.text}" at ${t.toFixed(2)}`;
        const { word } = chip;
        near(
          word.x1 - word.x0,
          chip.w - CHIP_MARGINS_PX * chip.k,
          40 * chip.k,
          `the words of ${which}`,
        );
        near(overlapPx(chip, placeAt(film, service, t)), 0, 1.5, `on the Service, ${which}`);
      }
    ok(small > 6 && whole > 20, `small in ${small} frames, whole in ${whole}`);
  }
});

test('send: on a line that turns round beside a box, the edge of that box hides nothing of the message further on', () => {
  const GROWING_PX = 62; // so far from a box it still grows or shrinks

  let sender;
  let receiver;
  let sent;
  const film = build(() => {
    sender = box('a');
    receiver = box('b');
    const line = link(sender, receiver);
    show(row(box('you'), col(sender, box('mid'), receiver)), line);
    say`One ${() => {
      sent = line.send('GET /cart/now');
    }}two three four five six seven.`;
  });

  const between = momentsBetween(...journeyOf(sent), 0.02).filter((t) => {
    const chip = placeAt(film, sent, t);
    return (
      chip.y > bottom(placeAt(film, sender, t)) + GROWING_PX &&
      bottom(chip) < placeAt(film, receiver, t).y - GROWING_PX
    );
  });
  ok(between.length > 5, 'it never was between them');
  const small = between.filter((t) => placeAt(film, sent, t).k < 0.98 * placeAt(film, sender, t).k);
  same(small.length, 0, 'made smaller between the two boxes:');
});

test('messages: those between one frame and several parts do not lie on each other where they meet', () => {
  let messages;
  const film = build(() => {
    const nodes = [1, 2, 3].map((i) => box(`node ${i}`, { size: 's' }));
    const plane = col(box('API server'), box('scheduler'), { label: 'control plane' });
    const lines = nodes.map((node) => link(node, plane));
    show(row(col(...nodes), plane), ...lines);
    say`One ${() => {
      messages = lines.map((line) => line.send('ok'));
    }}two three four five six seven.`;
  });
  same(problemsOf(film), []);

  for (const t of momentsBetween(...journeyOf(messages[0]))) {
    const [upper, middle, lower] = messages.map((message) => placeAt(film, message, t));
    for (const other of [upper, lower]) {
      const px = overlapPx(other, middle);
      ok(px < 1, `they overlap by ${Math.round(px)} px at ${t.toFixed(2)}`);
    }
  }
});

test('message: of two lines between the same things: what travels on one touches neither the other nor its words', () => {
  let up;
  const film = build(() => {
    const sent = list(['1', '2', '3', '4', '5', '6', '7'], { across: true });
    const got = list(['1', '2'], { across: true, capacity: 7 });
    const down = link(sent, got, { label: 'down' });
    up = link(got, sent, { label: 'up' });
    show(col(sent, got), down, up);
    say`One ${() => up.send('got 1 and 2')}two three four five six seven.`;
  });
  same(problemsOf(film), []);

  for (const t of momentsBetween(...journeyOf(sentOn(up)), STEP_S)) {
    const wordsOfDown = textsAt(film, t).find((item) => item.text === 'down');
    ok(
      placeAt(film, sentOn(up), t).x > wordsOfDown.x1 + 20,
      `it touches the words of the other at ${t.toFixed(2)}`,
    );
  }
});

test('link: a message is drawn over every line, a line never over what it carries', () => {
  let lines;
  let sent;
  const film = build(() => {
    lines = threeToOne();
    say`one ${() => {
      sent = lines[0].send('x', { as: 'good' });
    }}two three four`;
  });

  const word = film.cues[0].t;
  for (const t of momentsBetween(word + 0.1, word + 0.51, STEP_S)) {
    const order = film.drawn(t).map((item) => item.node);
    const messageAt = order.indexOf(sent);
    ok(
      messageAt >= 0 && lines.every((line) => order.indexOf(line) < messageAt),
      `at ${t}: ${order.map((node) => node.title)}`,
    );
  }
});

test('link: a message grows out of its box and is not pale: the line under it never shows through', () => {
  let sent;
  const film = build(() => {
    const a = box('a');
    const b = box('b');
    const line = link(a, b);
    show(row(a, b), line);
    say`one ${() => {
      sent = line.send('x', { as: 'good' });
    }}two three four five`;
  });

  const [start] = journeyOf(sent);
  const chipShape = (t) =>
    inspect(film.frame(t)).find((item) => item.kind === 'rect' && item.fill === 'green');
  const widthAt = (t) => chipShape(t).x1 - chipShape(t).x0;
  for (const t of momentsBetween(start + 0.08, start + 0.52, STEP_S))
    ok(chipShape(t).alpha > 0.9, `pale at ${t}: ${chipShape(t).alpha}`);
  ok(widthAt(start + 0.05) < 0.95 * widthAt(start + 0.4), 'it does not grow');
});
