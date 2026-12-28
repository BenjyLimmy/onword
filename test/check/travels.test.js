// What the check sees as going from one place to another: how far, how fast, and how many different ways at once.
import { test } from 'node:test';
import { box, col, custom, link, row, say, show } from 'onword';
import { isTooFast, travels } from '../../src/check/travels.js';
import { ok, same } from '../support/assert.js';
import { build, evenWords } from '../support/build.js';
import { placeAt } from '../support/probe.js';

/** A client with a line to each of two servers, which are equally far away; `send` does something with the lines. */
function twoLines(send) {
  return build(() => {
    const client = box('client');
    const servers = [box('one'), box('two')];
    const lines = servers.map((server) => link(client, server));
    show(row(client, col(...servers)), ...lines);
    say`One two ${() => send(...lines)}three four five six seven eight.`;
  });
}

const messagesOf = (film) => travels(film).filter((way) => way.carrier);
const wordsOf = (ways) => ways.map(({ node }) => node.text);

test('travels: of two ways that are equally far and begin together, the one that was sent first is told first', () => {
  const film = twoLines((upper, lower) => {
    upper.send('on');
    lower.send('no');
  });
  const [first, second] = messagesOf(film);
  same(first.far, second.far, 'they are not equally far:');
  same(wordsOf([first, second]), ['on', 'no']);
  const turned = twoLines((upper, lower) => {
    lower.send('no');
    upper.send('on');
  });
  same(wordsOf(messagesOf(turned)), ['no', 'on']);
});

test('travels: different messages at once are as many ways, the same words to several are one', () => {
  const most = (film) => Math.max(...travels(film).many);
  same(most(twoLines((upper, lower) => [upper.send('hello'), lower.send('world')])), 2);
  same(most(twoLines((upper, lower) => [upper.send('hello'), lower.send('hello')])), 1);
});

test('travels: what stands in something that moves goes with it, and is not told by itself', () => {
  let inner;
  let frame;
  const film = build(() => {
    inner = box('inside');
    frame = col(inner, { label: 'frame' });
    const [left, right] = [box('left'), box('right')];
    show(row(frame, left, right));
    say`One two ${() => show(row(left, right, frame))}three four five six seven.`;
  });
  const moved = Math.abs(placeAt(film, inner, 0).x - placeAt(film, inner, film.duration).x);
  ok(moved > 80, `it went only ${moved} px`);
  const nodes = travels(film).map((way) => way.node);
  same([nodes.includes(frame), nodes.includes(inner)], [true, false]);
});

test('travels: words may go at 1500 px a second, a thing without words at 4000', () => {
  same(isTooFast({ words: true, peak: 1500 }), false);
  same(isTooFast({ words: true, peak: 1501 }), true);
  same(isTooFast({ words: false, peak: 4000 }), false);
  same(isTooFast({ words: false, peak: 4001 }), true);
});

/** A film in which the word of a movement is said so many seconds later. */
const shiftedBy = (seconds, move) => {
  const later = (who, text) => {
    const { words, duration } = evenWords(who, text);
    return {
      words: words.map(([a, b]) => [a + seconds, b + seconds]),
      duration: duration + seconds,
    };
  };
  return build(move, { times: later });
};

test('travels: a short way has the same highest speed wherever it begins between two looks', () => {
  const words = () => {
    const wall = custom({
      w: 1920,
      h: 1080,
      state: { u: 0 },
      draw: (pen, s) => pen.text('letter', 300 + 560 * s.u, 500, { size: 60 }),
    });
    show(wall);
    say`One two ${() => wall.to({ u: 1 }, { d: 0.6 })}three four five six.`;
  };
  const speeds = Array.from({ length: 9 }, (_, i) => {
    const [way] = travels(shiftedBy(i * 0.005, words));
    return way.peak;
  });
  const [least, most] = [Math.min(...speeds), Math.max(...speeds)];
  ok(least > 1200 && most < 1900, `${least} to ${most} px a second: not near the limit`);
  ok(most - least < 2, `${least.toFixed(0)} to ${most.toFixed(0)} px a second`);
});
