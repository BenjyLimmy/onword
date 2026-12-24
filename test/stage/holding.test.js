// Things that another one holds: they are small, stand beside it and go with it.
import { test } from 'node:test';
import {
  bars,
  box,
  cells,
  col,
  histogram,
  lanes,
  list,
  remove,
  row,
  ruler,
  say,
  shapes,
  show,
  table,
} from 'onword';
import { inspect } from '../../src/draw/index.js';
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

const keysSeen = (film) =>
  textsAt(film, film.duration).filter((item) => item.text === 'key').length;

test('hold: what a second owner holds goes there; a copy stays with the first one', () => {
  for (const [options, count] of [
    [undefined, 1],
    [{ copy: true }, 2],
  ]) {
    let parts;
    const film = build(() => {
      const [a, b, key] = [box('a'), box('b'), box('key')];
      parts = { a, b, key };
      show(row(a, b));
      say`One ${() => a.hold(key)}two three four five. Then ${() => b.hold(key, options)}it goes on.`;
    });

    same(problemsOf(film), []);
    same(keysSeen(film), count);
    const { a, b, key } = parts;
    near(
      middleX(placeAt(film, key, film.duration)),
      middleX(placeAt(film, count === 1 ? b : a, film.duration)),
      0.01,
    );
  }
});

test('hold: two owners in one function are told to ask for a copy', () => {
  const twice = (options) =>
    build(() => {
      const [a, b, key] = [box('a'), box('b'), box('key')];
      show(row(a, b));
      say`One ${() => {
        a.hold(key);
        b.hold(key, options);
      }}two three four five.`;
    });

  same(
    twice().problems.map((p) => p.what),
    ['box "key" is held by box "a" and by box "b" at the same time, and it is one thing'],
  );
  const film = twice({ copy: true });
  same(problemsOf(film), []);
  same(keysSeen(film), 2);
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

/** A crowd of three, alone or above another one, and a box held by every one that is asked to. */
const crowdsThatHold = (crowds, holders) => {
  let heaps;
  let tags;
  const film = build(() => {
    tags = holders.map(() => box('own repo'));
    heaps = Array.from({ length: crowds }, () => cells(3, { size: 'l', icon: 'cube' }));
    show(crowds > 1 ? col(...heaps) : heaps[0]);
    say`Each has ${() => {
      holders.forEach((nth, i) => {
        heaps[nth].hold(tags[i]);
      });
    }}its own repository and its own code.`;
  });
  return { film, heaps, tags };
};

test('hold: a box held by a crowd stands under it at its own size, however many crowds are in the picture', () => {
  const alone = crowdsThatHold(1, [0]);
  const own = placeAt(alone.film, alone.tags[0], 3);

  for (const holders of [[0], [1], [0, 1]]) {
    const { film, heaps, tags } = crowdsThatHold(2, holders);
    holders.forEach((nth, i) => {
      const [crowd, held] = [heaps[nth], tags[i]].map((thing) => placeAt(film, thing, 3));
      near(held.w / held.k, own.w / own.k, 0.01, 'its width');
      near(held.h / held.k, own.h / own.k, 0.01, 'its height');
      ok(held.y > bottom(crowd), 'it lies on the crowd');
    });
    same(problemsOf(film), []);
  }
});

const HOLDERS = {
  bars: () => bars({ before: 5, after: 3 }),
  cells: () => cells(3, { size: 'l', icon: 'cube' }),
  histogram: () => histogram({ from: 0, to: 100 }),
  lanes: () => lanes([['web', [0, 14, 'runs']]], { to: 40, unit: 's' }),
  list: () => list(['one', 'two', 'three']),
  ruler: () => ruler({ from: 0, to: 10 }),
  shapes: () => {
    const board = shapes();
    board.circle(2, { label: 'round' });
    return board;
  },
  table: () => table(['nr', 'name'], [[1, 'mia']]),
};
const HELD = {
  box: () => box('own repo', { size: 'l' }),
  list: () => list(['a word that is longer than any in the holder', 'two']),
  cells: () => cells(2),
};

test('hold: a part looks the same whatever it holds', () => {
  for (const [name, make] of Object.entries(HOLDERS)) {
    /** What is drawn of the part itself while it holds this: rectangles, lines, words. */
    const drawnWith = (makeHeld) => {
      let holder;
      let held;
      const film = build(() => {
        holder = make();
        held = makeHeld?.();
        show(holder);
        say`Each has ${() => held && holder.hold(held)}its own repository and its own code.`;
      });
      const own = film
        .drawn(3)
        .filter(({ node, op }) => op && node.within(holder) && !(held && node.within(held)));
      const items = own.flatMap(({ op, window }) => inspect([op], window));
      return { problems: problemsOf(film), items: items.map(({ kind, text }) => text ?? kind) };
    };

    const plain = drawnWith(null);
    for (const [what, makeHeld] of Object.entries(HELD))
      same(drawnWith(makeHeld), plain, `${name} with ${what}:`);
  }
});

test('hold: the box into which a frame folds is no larger for what it holds', () => {
  const widthWith = (size) => {
    let cards;
    const film = build(() => {
      cards = row(box('one', { size: 's' }), box('two', { size: 's' }), { label: 'chart' });
      show(row(cards, box('cluster')));
      say`One ${() => {
        cards.fold();
        cards.hold(box('image', { size }));
      }}two three four five.`;
    });
    const place = placeAt(film, cards, film.duration - 0.1);
    return place.w / place.k;
  };

  near(widthWith('xl'), widthWith('s'), 0.5);
});
