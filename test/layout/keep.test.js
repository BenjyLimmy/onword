// What is in the picture keeps its place and its size when something comes or goes.
import { test } from 'node:test';
import { add, box, col, link, row, say, show } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { expectUnmoved } from '../support/movement.js';
import { bottom, middleX, pictureSetsOut, placeAt, right, wordStart } from '../support/probe.js';
import { words } from '../support/words.js';

/** Where a frame is drawn: round what is in it by now. */
const extentAt = (film, frame, t) =>
  film.at(t, () => {
    const { x, y, w, h, k } = film.extent(frame);
    return { x, y, w: w * k, h: h * k };
  });

const isInside = (inner, outer) =>
  inner.x >= outer.x - 0.5 &&
  inner.y >= outer.y - 0.5 &&
  right(inner) <= right(outer) + 0.5 &&
  bottom(inner) <= bottom(outer) + 0.5;

test('keep: add, insert, swap, remove and a line with words move nothing in a picture that is nearly complete, early or late', () => {
  let a;
  let b;
  let c;
  const film = build(() => {
    a = box('a');
    b = box('b', { icon: 'gear' });
    c = box('c');
    const inserted = box('e', { sub: 'a second line' });
    const left = col(a, c);
    const more = col(box('w'), box('x'), box('y'), box('z'));
    const all = row(left, b, more);
    show(all);
    say`${words(20)} ${() => left.add(box('d'))}one two three.`;
    say`One ${() => all.insert(2, inserted)}two ${() => left.swap(c, box('g'))}three.`;
    say`One ${() => all.add(link(inserted, b, { label: 'a word on it' }))}two ${() => all.remove(inserted)}three four.`;
  });

  for (const thing of [a, b]) expectUnmoved(film, thing);
  expectUnmoved(film, c, 0, wordStart(film, 1, 'two'));
  same(film.pictures[0].glides, []);
});

test('keep: a frame is drawn round what is in it, grows when more comes, and moves nothing by that', () => {
  let a;
  let b;
  let beside;
  let node;
  const film = build(() => {
    a = box('a');
    b = box('b');
    beside = box('c');
    node = col(a, { label: 'node' });
    show(row(node, beside));
    say`One two three four ${() => node.add(b)}five six seven eight.`;
  });
  const before = extentAt(film, node, film.cues[0].from - 0.05);
  const after = extentAt(film, node, film.duration);

  ok(after.h > before.h + 100, `the frame is ${before.h} px high, then ${after.h}`);
  near(before.x, after.x);
  near(before.y, after.y);

  const added = placeAt(film, b, film.duration);
  ok(isInside(placeAt(film, a, 0), before), 'a is not in the frame');
  ok(!isInside(added, before), 'the frame has room for b before that comes');
  ok(isInside(added, after), 'b is not in the frame');

  for (const thing of [a, beside]) expectUnmoved(film, thing);
  same(problemsOf(film), []);
});

test('keep: frames that are laid out under each other with one width keep it while one of them fills', () => {
  let full;
  let filling;
  let b;
  const film = build(() => {
    b = box('b');
    full = row(box('a'), box('d'), { label: 'node 1' });
    filling = row(b, { label: 'node 2' });
    show(col(full, filling));
    say`One two three four ${() => filling.add(box('c'))}five six seven eight.`;
  });

  for (const t of [0.8, film.duration])
    near(extentAt(film, full, t).w, extentAt(film, filling, t).w, 0.5, `at ${t} s`);
  expectUnmoved(film, b);
});

test('keep: a frame stands round its things when one of them goes out of a row in it and into the frame itself', () => {
  let pod;
  let first;
  let controller;
  const film = build(() => {
    first = box('a long name');
    controller = box('controller');
    const containers = col(first, { gap: 'near' });
    const both = row(containers, controller);
    pod = col(both, { label: 'pod' });
    show(row(box('x'), pod));
    say`One two three four ${() => containers.add(box('b'))}five six seven eight.`;
    say`One two ${() => pod.swap(both, containers)}three four five six.`;
  });

  for (const t of [
    0,
    pictureSetsOut(film, 0, 'five') - 0.05,
    pictureSetsOut(film, 1, 'three') - 0.05,
    film.duration,
  ]) {
    const frame = extentAt(film, pod, t);
    const isThere = placeAt(film, controller, t).here > 0.5;
    for (const thing of isThere ? [first, controller] : [first]) {
      const place = placeAt(film, thing, t);
      ok(
        place.x >= frame.x + 20 &&
          right(place) <= right(frame) - 20 &&
          place.y >= frame.y &&
          bottom(place) <= bottom(frame),
        `at ${t.toFixed(1)} s ${thing.title} from ${place.x} to ${right(place)} is not in the frame from ${frame.x} to ${right(frame)}`,
      );
    }
  }
});

test('keep: a line to what comes later has its room from the start', () => {
  let a;
  let c;
  const film = build(() => {
    a = box('a');
    c = box('c');
    const b = box('b');
    const cards = row(a, b);
    show(cards);
    say`One ${() => cards.swap(b, c)}two three ${() => add(link(a, c, { label: 'a long word on it' }))}four five.`;
  });

  expectUnmoved(film, a);
  const [from, to] = [placeAt(film, a, 0), placeAt(film, c, film.duration)];
  ok(to.x - to.w / 2 >= middleX(from) + 60, 'no room for the line');
  same(
    problemsOf(film).filter((what) => /no free place/.test(what)),
    [],
  );
});
