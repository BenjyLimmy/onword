// A part that is sent, words that are sent once more, and a receiver that stands in a drawing.
import { test } from 'node:test';
import { box, custom, link, list, row, say, show } from 'onword';
import { inspect } from '../../../src/draw/index.js';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { seenAt } from '../../support/links.js';
import { journeyOf, momentsBetween, placeAt, right, sentOn } from '../../support/probe.js';

/** The words that are to be read at t, at the place where they stand. */
const wordsAt = (film, words, t) =>
  inspect(film.frame(t)).filter(({ text, alpha }) => text === words && alpha > 0.5);

test('sent part: one that nobody takes goes in behind the side of its receiver', () => {
  let bank;
  let line;
  const film = build(() => {
    const shop = box('shop');
    bank = box('bank');
    line = link(shop, bank);
    show(row(shop, bank), line);
    say`One ${() => line.send(box('card', { icon: 'key' }))}two three four five six seven eight nine ten eleven twelve.`;
    say`One more sentence follows after that, and another one is not needed.`;
  });
  same(problemsOf(film), []);
  const message = sentOn(line);
  const [{ t }] = message.tracks.into.keys.filter((key) => key.d);
  const before = placeAt(film, message, t - 0.01);
  const half = placeAt(film, message, t + 0.21);
  ok(right(before) <= placeAt(film, bank, t).x + 1, 'it stands before its receiver');
  ok(right(half) > placeAt(film, bank, t).x + 20, 'it does not go in');
  ok(half.h < before.h, 'it is higher than its receiver all the way in');
  same(wordsAt(film, 'card', t + 0.45).length, 0);
});

test('sent part: the very part comes back, and is seen all the way', () => {
  let card;
  let line;
  const film = build(() => {
    const [shop, bank] = [box('shop'), box('bank')];
    card = box('card');
    line = link(shop, bank);
    show(row(shop, bank), line);
    say`One ${() => line.send(card)}two three four five six ${() => line.reply(card)}seven eight nine ten eleven twelve.`;
  });
  same(problemsOf(film), []);
  const [setsOut, arrives] = journeyOf(sentOn(line, 1));
  for (const t of momentsBetween(setsOut + 0.1, arrives))
    same(wordsAt(film, 'card', t).length, 1, `at ${t.toFixed(2)}`);
});

test('sent part: an item goes from its row onto the line, with a face behind its words', () => {
  let queue;
  let line;
  const film = build(() => {
    queue = list(['one', 'two', 'three']);
    const worker = box('worker');
    line = link(queue, worker);
    show(row(queue, worker), line);
    say`One ${() => line.send(queue.shift())}two three four five six seven eight nine ten.`;
  });
  same(problemsOf(film), []);
  const [setsOut, arrives] = journeyOf(sentOn(line));
  for (const t of momentsBetween(setsOut, arrives))
    same(wordsAt(film, 'one', t).length, 1, `at ${t.toFixed(2)}`);
  const late = arrives - 0.1;
  const [words] = wordsAt(film, 'one', late);
  const isFace = ({ kind, x0, x1, fill, alpha }) =>
    kind === 'rect' && fill && alpha > 0.9 && x0 < words.x0 && x1 > words.x1 && x1 - x0 < 400;
  ok(inspect(film.frame(late)).some(isFace), 'the line runs through its words');
});

test('sent part: words that are handed back look as they did', () => {
  let sent;
  let back;
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    const line = link(a, b);
    show(row(a, b), line);
    say`One ${() => {
      sent = line.send('check', { as: 'good' });
      back = line.reply(sent);
    }}two three four five six seven eight nine ten eleven.`;
  });
  same(problemsOf(film), []);
  same(back.text, 'check');
  const [t] = journeyOf(back).map((v) => v + 0.4);
  same(back.now.as, sent.now.as);
  ok(seenAt(film, back, t).share > 0.9, 'it is not seen');
});

test('sent part: a part at a place of a drawing hides what goes into it, like any part', () => {
  let web;
  let line;
  const film = build(() => {
    const town = custom({
      w: 900,
      h: 400,
      places: { door: [560, 120, 220, 150] },
      draw(pen) {
        pen.rect(0, 0, 900, 400, { fill: 'sunk' });
      },
    });
    web = box('web');
    const out = box('out');
    line = link(out, web);
    show(row(town, out));
    say`One ${() => town.at('door').put(web)}two three four five six.`;
    say`Seven ${() => line.send('ready?')}eight nine ten eleven twelve thirteen.`;
  });
  same(problemsOf(film), []);
  const [, arrives] = journeyOf(sentOn(line));
  const side = right(placeAt(film, web, arrives));
  near(seenAt(film, sentOn(line), arrives + 0.15).x0, side, 2, 'it lies on it');
  same(seenAt(film, sentOn(line), arrives + 0.45).share, 0);
});

test('sent part: one of which its function makes something at once does not wait before the side', () => {
  let store;
  let line;
  const film = build(() => {
    const shop = box('shop');
    store = box('store', { sub: 'empty' });
    line = link(shop, store);
    show(row(shop, store), line);
    say`One ${() => {
      line.send(box('eggs'));
      store.set({ sub: 'six eggs' });
    }}two three four five six seven eight nine ten.`;
  });
  same(problemsOf(film), []);
  const [, arrives] = journeyOf(sentOn(line));
  same(wordsAt(film, 'eggs', arrives - 0.05).length, 1);
  same(wordsAt(film, 'eggs', arrives + 0.6).length, 0, 'it still waits');
});
