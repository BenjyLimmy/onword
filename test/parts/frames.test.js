// The frames of layouts: their tone and width, and how they come, grow and go.
import { test } from 'node:test';
import { box, cells, col, row, say, show, text } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import {
  expectAlwaysSeen,
  expectInsideFrames,
  expectNoJump,
  expectUnmoved,
} from '../support/movement.js';
import {
  bottom,
  cueAt,
  drawnFor,
  momentsBetween,
  placeAt,
  right,
  textsAt,
  wordsAt,
} from '../support/probe.js';
import { textNamed } from '../support/screen.js';

const STEP_S = 1 / 30;

const faceOf = (film, frame, t) => drawnFor(film, frame, t).find((item) => item.kind === 'rect');

test('frame: one that stands in another has the other tone and a line that is seen; a third is as the first', () => {
  let frames;
  const film = build(() => {
    const inmost = row(box('x', { size: 's' }), { label: 'inmost' });
    const inner = row(inmost, { label: 'inner' });
    const outer = row(inner, { label: 'outer' });
    frames = [outer, inner, inmost];
    show(outer);
    say`One two three.`;
  });

  const [outer, inner, inmost] = frames.map((frame) => faceOf(film, frame, 1));
  const tones = [outer, inner, inmost].map((face) => String(face.fill));
  ok(tones[0] !== tones[1] && tones[0] === tones[2], `the tones are ${tones.join(' | ')}`);
  ok(
    inner.width > outer.width + 1 && inmost.width > outer.width + 1,
    `lines ${outer.width} ${inner.width} ${inmost.width}`,
  );
});

test('frame: it is as wide as the widest title it gets in the picture', () => {
  const title = 'pod web-1: not ready';
  const MARGINS_PX = 70;

  let pod;
  const film = build(() => {
    pod = row(box('w', { size: 's' }), { label: 'pod' });
    show(row(pod, box('b')));
    say`One ${() => pod.set({ label: title })}two three four.`;
  });
  const titleWidth = film.at(1, () => film.pen().measure(title, { size: 's' }));
  for (const t of [0.6, film.duration - 0.1]) {
    const { w } = placeAt(film, pod, t);
    ok(w >= titleWidth + MARGINS_PX, `at ${t} the frame is ${w} wide, its title ${titleWidth}`);
  }
});

test('frame: it has grown before the new thing in it can be seen', () => {
  let words;
  let pod;
  const film = build(() => {
    const web = box('web');
    words = text('Restarts: 0');
    pod = col(web, { label: 'pod' });
    show(row(box('shop'), pod));
    say`One ${() => pod.add(words)}two three four five six.`;
  });
  same(problemsOf(film), []);

  let seen = 0;
  for (const t of momentsBetween(0.3, film.duration, STEP_S)) {
    const inner = placeAt(film, words, t);
    if (inner.here < 0.02) continue;
    seen += 1;
    const outer = placeAt(film, pod, t);
    ok(
      bottom(inner) <= bottom(outer) + 1 &&
        inner.x >= outer.x - 1 &&
        right(inner) <= right(outer) + 1,
      `outside at ${t.toFixed(2)}`,
    );
  }
  ok(seen > 10, `the new thing is seen in ${seen} frames`);
});

test('frame: a layout that gets its label later has room for its frame from the start, and nothing in it moves', () => {
  const filmWith = (change) => {
    let boxes;
    const film = build(() => {
      boxes = [box('web'), box('api')];
      const cards = row(...boxes);
      show(cards);
      say`One two three four ${() => change(cards)}five six seven eight nine ten.`;
    });
    return { film, boxes };
  };
  const { film, boxes } = filmWith((cards) => cards.set({ label: 'node' }));
  const without = filmWith(() => {});

  near(
    placeAt(film, boxes[0], 0).w,
    placeAt(without.film, without.boxes[0], 0).w,
    0.5,
    'its boxes are smaller for the frame',
  );
  for (const each of boxes) {
    expectUnmoved(film, each);
    expectAlwaysSeen(film, each);
    expectNoJump(film, each);
  }
  expectInsideFrames(film);
  same(problemsOf(film), []);
});

test('frame: it is drawn in when the label comes, its words when there is room for them, and it goes the same way', () => {
  let cards;
  let heap;
  const film = build(() => {
    heap = cells(4);
    cards = row(heap);
    show(cards);
    say`One two three four ${() => cards.set({ label: 'node' })}five six seven eight nine ten ${() => cards.set({ label: null })}eleven twelve thirteen fourteen.`;
  });
  same(problemsOf(film), []);

  const comes = cueAt(film, 0, 'five');
  const drawnAt = (t) => faceOf(film, cards, t)?.alpha ?? 0;
  same(drawnAt(comes - 0.05), 0);
  ok(drawnAt(comes + 0.1) < 0.2, 'the frame is there at once');
  ok(drawnAt(comes + 0.3) > drawnAt(comes + 0.1), 'the frame does not come');
  same(drawnAt(comes + 1), 1);
  same(drawnAt(film.duration), 0);

  ok(!wordsAt(film, comes - 0.05).includes('node'), 'the title is there too early');
  ok(textNamed(film, comes + 1, 'node').alpha > 0.99, 'the title does not come');
  ok(!wordsAt(film, film.duration).includes('node'), 'the title does not go');
  for (const t of momentsBetween(0, film.duration, STEP_S)) {
    const title = textsAt(film, t).find((item) => item.text === 'node' && item.alpha > 0.1);
    if (title)
      ok(
        placeAt(film, heap, t).y >= title.y1 - 6,
        `the title lies on the cells at ${t.toFixed(2)}`,
      );
  }

  const [first, last] = [0, film.duration].map((t) => placeAt(film, heap, t));
  near(last.x, first.x, 0.01, 'x');
  near(last.y, first.y, 0.01, 'y');
  expectNoJump(film, heap);
  expectInsideFrames(film);
});
