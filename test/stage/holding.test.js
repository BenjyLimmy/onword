// Things that another one holds: they are small, stand beside it and go with it.
import { test } from 'node:test';
import { box, col, list, remove, row, say, show } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { expectInsideFrames } from '../support/movement.js';
import { bottom, cueAt, middleX, placeAt, textsAt } from '../support/probe.js';

test('hold: what is held is small, moves with its owner and leaves with it', () => {
  let owner;
  let key;
  const film = build(() => {
    owner = box('a');
    key = box('key');
    const other = box('b');
    show(row(owner, other));
    say`One ${() => owner.hold(key)}two three four. ${() => show(row(other, owner))}Five six seven. ${() => remove(owner)}Eight nine ten.`;
  });
  const [travels, leaves] = [cueAt(film, 0, 'Five'), cueAt(film, 0, 'Eight')];

  for (const t of [travels - 0.1, travels + 0.3, travels + 0.6, leaves - 0.1]) {
    const [above, held] = [placeAt(film, owner, t), placeAt(film, key, t)];
    near(middleX(held), middleX(above), 0.01);
    ok(held.y > bottom(above), 'it is not under its owner');
    ok(held.h < above.h, 'it is not smaller');
  }
  near(placeAt(film, key, leaves + 0.6).here, 0);
  same(problemsOf(film), []);
});

test('hold: one thing held by two owners is drawn at both', () => {
  const film = build(() => {
    const [a, b, key] = [box('a'), box('b'), box('key')];
    show(row(a, b));
    say`One ${() => {
      a.hold(key);
      b.hold(key);
    }}two three four five.`;
  });

  same(textsAt(film, film.duration).filter((item) => item.text === 'key').length, 2);
});

test('hold: what is held gets the room its new words need, also at the side of a folded frame', () => {
  for (const isFolded of [true, false]) {
    let tag;
    const film = build(() => {
      const cards = row(box('one'), box('two'), { label: 'chart' });
      tag = box('image', { size: 's' });
      show(row(cards, box('cluster')));
      say`One ${() => {
        if (isFolded) cards.fold();
        cards.hold(tag);
      }}two three four five.`;
      say`Then ${() => tag.to('image: web:2')}goes one, and more is said.`;
    });
    const widthAt = (t) => {
      const { w, k } = placeAt(film, tag, t);
      return w / k;
    };
    const neededAt = (t) => film.at(t, () => tag.def.compact.call(tag, film.pen(), tag.read()).w);

    for (const t of [film.cues[1].from - 0.1, film.duration - 0.1])
      ok(
        Math.abs(widthAt(t) - neededAt(t)) < 1,
        `it is ${widthAt(t)} px wide and needs ${neededAt(t)} at ${t}`,
      );
  }
});

test('hold: what is held comes into sight when the frame has room for it', () => {
  const film = build(() => {
    const web = box('web', { size: 's' });
    const pod = col(web, { label: 'pod' });
    show(row(pod, box('x')));
    say`One two ${() => {
      web.hold(list(['one', 'two', 'three', 'four'], { across: true }));
      show(row(pod, box('y')));
    }}three four five six seven eight nine ten.`;
  });

  expectInsideFrames(film);
  same(problemsOf(film), []);
});
