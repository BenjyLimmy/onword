// The frame that every sentence leaves on the screen, for look --words.
import { test } from 'node:test';
import { box, link, pause, row, say, show, think } from 'onword';
import { sentenceFrames } from '../../src/check/index.js';
import { near, ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { wordsAt } from '../support/probe.js';

const framesOf = (body) => {
  const film = build(body);
  return { film, frames: sentenceFrames(film) };
};

test('moments: every sentence has one frame, after its last word and before the next one', () => {
  const { film, frames } = framesOf(() => {
    show(box('store'));
    say`One two three. Four five six.`;
    think(6);
    say`Seven eight nine.`;
  });
  same(
    frames.map(({ row }) => row.text),
    ['One two three.', 'Four five six.', 'Seven eight nine.'],
  );
  for (const [i, { t, row }] of frames.entries()) {
    ok(t >= row.end - 0.01, `sentence ${row.n} is not over at ${t}`);
    ok(t < (frames[i + 1]?.row.start ?? film.duration), `sentence ${row.n + 1} has begun at ${t}`);
  }
  near(frames[1].t, frames[1].row.end, 0.01, 'the time to think is not part of the sentence');
  for (const { middle, row } of frames) near(middle, (row.start + row.end) / 2, 0.001);
});

test('moments: what the last words bring is there, also when it comes at the end of the line', () => {
  const { film, frames } = framesOf(() => {
    const store = box('store');
    show(store);
    say`One two three ${() => store.to('full')}four.`;
    say`Five six seven. ${() => store.to('empty')}`;
    pause(2);
    say`Eight nine.`;
  });
  ok(wordsAt(film, frames[0].t).includes('full'));
  ok(wordsAt(film, frames[1].t).includes('empty'));
});

test('moments: a new picture behind the line is not in the frame of its last sentence', () => {
  const { film, frames } = framesOf(() => {
    show(box('store'));
    say`One two three. Four five six.`;
    show(box('post'));
    say`Seven eight nine.`;
  });
  ok(frames[1].t < film.pictures[1].t, `${frames[1].t} is not before ${film.pictures[1].t}`);
  same(wordsAt(film, frames[1].t), ['store']);
});

test('moments: what begins with the next sentence is not in the frame, so that a change one sentence late is seen', () => {
  const { film, frames } = framesOf(() => {
    const [a, b] = [box('sender'), box('store')];
    const way = link(a, b);
    show(row(a, b), way);
    say`The sender hands it over now. ${() => way.send('letter')}The store keeps it for a day.`;
  });
  same(wordsAt(film, frames[0].t).includes('letter'), false);
  ok(!film.events.some((e) => e.kind === 'journey' && e.t < frames[0].t));
});
