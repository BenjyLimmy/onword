// Everything in a picture has one scale, and the picture fits the frame.
import { test } from 'node:test';
import { add, box, cells, col, custom, link, list, remove, row, say, show, text } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { placesOf } from '../support/movement.js';
import { bottom, middle, placeAt, right } from '../support/probe.js';
import { words } from '../support/words.js';

/** The height that a picture may have, in px. */
const FULL_HEIGHT = 888;
const LEAST_SCALE = 0.9;

const scalesOf = (film) => film.scales.map((scale) => scale.k);

test('layout: where only shorter lines and less room at one time together make it fit, it fits', () => {
  const film = build(() => {
    const [a, b] = ['a', 'b'].map((name) => box(name, { icon: 'server' }));
    const line = link(a, b);
    const [long, third, fourth] = ['x'.repeat(26), 'yyyyyy', 'zzzzzz'].map((name) => box(name));
    const cards = row(a, b, long);
    show(cards, line);
    say`One two ${() => line.send('a word that is long')}three four ${() => cards.remove(long)}five six seven eight ${() => cards.add(third)}nine ${() => cards.add(fourth)}ten eleven twelve.`;
  });

  same(problemsOf(film), []);
});

test('layout: one scale from one show to the next, kept when one step would be the only gain', () => {
  let a;
  const film = build(() => {
    a = box('a');
    const heap = cells(100);
    show(row(a, box('b')));
    say`One ${() => add(heap)}two three four five.`;
    say`Now ${() => show(row(a, heap))}two three four five six.`;
    say`Then ${() => show(a)}two three four five six.`;
  });

  same(film.pictures.length, 3);
  const inTheFirst = placesOf(film, a, 0, film.pictures[1].t).map((place) => place.k);
  same(new Set(inTheFirst).size, 1, 'scales in the first picture:');
  for (const scale of scalesOf(film))
    ok([1.5, 1.35, 1.2, 1.1, 1, LEAST_SCALE].includes(scale), `scale ${scale}`);
});

test('layout: the picture fits the frame and stands in its middle', () => {
  let cards;
  const film = build(() => {
    cards = row(box('a'), cells(60), col(text('one'), text('two')));
    show(cards);
    say`One.`;
  });
  const place = placeAt(film, cards, 0);

  const [x, y] = middle(place);
  near(x, 960, 0.1);
  near(y, 540, 0.1);
  ok(place.x >= 95.9 && place.w <= 1728.1 && place.h <= FULL_HEIGHT + 0.1, JSON.stringify(place));
});

test('layout: a message does not make a picture smaller', () => {
  const fourInAColumn = (message) =>
    build(() => {
      const boxes = ['API server', 'kubelet', 'node 1', 'pod'].map((name) => box(name));
      const links = [0, 1, 2].map((i) => link(boxes[i], boxes[i + 1]));
      show(col(...boxes), links);
      say`one ${() => {
        if (message) for (const line of links) line.send(message);
      }}two three four five six seven eight nine ten`;
    });
  const [without, withMessage] = [fourInAColumn(null), fourInAColumn('GET /')];

  ok(without.scales[0].k >= 1, `without a message it is drawn at ${without.scales[0].k}`);
  ok(withMessage.scales[0].k >= 1, `with one it is drawn at ${withMessage.scales[0].k}`);
  same(problemsOf(withMessage), []);
});

test('layout: what comes and goes makes a picture a little smaller, and then nothing moves', () => {
  const oneGoesOneComes = build(() => {
    const column = col(box('a', { icon: 'user' }), box('b', { icon: 'cloud' }), box('c'));
    show(column);
    say`one two ${() => column.remove(column.kids[0])}three four five six seven eight nine ten eleven twelve`;
    say`one two three ${() => column.insert(2, box('d', { icon: 'cloud' }))}four five six seven eight nine ten`;
  });
  const oneGoesOver = build(() => {
    const a = box('a', { icon: 'user' });
    const upper = col(a, box('b', { icon: 'cloud' }));
    const whole = col(upper, box('x'));
    show(whole);
    say`one two three four five six seven eight nine ten ${() => {
      upper.remove(a);
      whole.insert(2, a);
    }}eleven twelve thirteen fourteen fifteen sixteen`;
  });

  for (const film of [oneGoesOneComes, oneGoesOver]) {
    same(scalesOf(film), [LEAST_SCALE]);
    same(film.pictures[0].glides, []);
    same(problemsOf(film), []);
  }
});

test('layout: a line that goes round the others makes no gap wider, one that goes through the gap does', () => {
  const gapWith = (linked) => {
    let controller;
    let first;
    const film = build(() => {
      controller = box('controller');
      const pods = ['one', 'two', 'three'].map((name) => box(name));
      first = pods[0];
      const line = linked === null ? [] : link(controller, pods[linked]);
      const left = col(controller, col(...pods, { gap: 'near' }));
      show(row(left, box('beside', { size: 'xl', icon: 'cloud' })), line);
      say`one two three four five six`;
    });
    return placeAt(film, first, 1.5).y - bottom(placeAt(film, controller, 1.5));
  };
  const [without, toTheFirst, toTheThird] = [null, 0, 2].map(gapWith);

  near(toTheThird, without, 1);
  ok(toTheFirst > without + 20, `${toTheFirst} for a line, ${without} without`);
});

test('layout: a picture below its full size says so, and what makes it so large, from the outside in', () => {
  const film = build(() => {
    const api = box('API server', { icon: 'cloud' });
    const kubelet = box('kubelet');
    const node1 = col(kubelet, box('web-1', { icon: 'cloud' }), { label: 'node 1' });
    const node2 = col(box('kubelet'), box('web-2', { icon: 'cloud' }), { label: 'node 2' });
    const line = link(api, kubelet);
    show(row(col(api, node1), node2, { lined: true }), line);
    say`one ${() => line.send('GET /')}two three four five six seven eight nine ten`;
  });
  same(scalesOf(film), [LEAST_SCALE]);

  const { text: told } = film.pictures[0].small;
  ok(
    /^this picture is drawn at 90 %, its height decides: \d+ px less and it is drawn at 100 %\. row \d+ = col \d+ \+ 96 for gaps; col \d+ = box "API server" \d+ \+ col "node 1" \d+ \+ \d+ for the line with "GET \/" \(\d+ without the word\)(;|$)/.test(
      told,
    ),
    told,
  );
  const [, tooMuch] = told.match(/: (\d+) px less and/);
  const [, whole] = told.match(/row (\d+) =/);
  same(Number(whole) - Number(tooMuch), FULL_HEIGHT, told);
});

test('layout: a picture at its full size says nothing of it', () => {
  const film = build(() => {
    show(box('a'));
    say`one two three`;
  });

  same(film.pictures[0].small, undefined);
});

test('layout: a picture that is a hair too high at the smallest scale is drawn, also with a line that goes round it', () => {
  const filmWith = (h) =>
    build(() => {
      const [a, b, c] = [box('a'), box('b'), box('c')];
      const line = link(a, c);
      const drawing = custom({
        w: 300,
        h,
        draw(pen) {
          pen.rect(0, 0, 300, h, { fill: 'ink' });
        },
      });
      show(col(row(a, b, c), drawing), line);
      say`One ${() => line.send('GET /')}two three four five.`;
    });
  const isRefused = (film) => film.problems.some(({ what }) => /than the frame/.test(what));

  let highest = 0;
  for (let h = 600; h < 1000; h += 2) {
    const film = filmWith(h);
    if (isRefused(film)) break;
    highest = film.pictures[0].root.naturalSize.h * LEAST_SCALE;
  }
  ok(
    highest > FULL_HEIGHT + 2 && highest < FULL_HEIGHT * 1.01 + 1,
    `the highest that is drawn is ${highest.toFixed(1)} px of ${FULL_HEIGHT}`,
  );
});

test('layout: a line has its room where its ends stand while it is there, not where they stand at the end of the picture', () => {
  const filmWith = (change) => {
    let scheduler;
    let pod;
    const film = build(() => {
      scheduler = box('scheduler');
      pod = box('pod');
      const node = col(box('kubelet'), { label: 'node 1' });
      const line = link(scheduler, pod, { label: 'puts it on node 1' });
      show(col(row(scheduler, col(pod, box('web'))), node), line);
      say`One two three four ${() => change({ line, node, pod })}five six seven.`;
    });
    const [from, to] = [placeAt(film, scheduler, 1), placeAt(film, pod, 1)];
    return { film, freePx: (to.x - right(from)) / from.k };
  };
  const stays = filmWith(() => {});
  const goes = filmWith(({ line, node, pod }) => {
    remove(line);
    node.add(pod);
  });

  ok(stays.freePx > 300, `${stays.freePx} px between them`);
  near(goes.freePx, stays.freePx, 1, 'the room of the line');
  same(problemsOf(goes.film), []);
});

test('layout: a picture that is low is shown larger', () => {
  const film = build(() => {
    show(text('hello'));
    say`${words(26)}`;
    say`${words(14)}`;
  });

  ok(film.scales[0].k > 1.5, `scale ${film.scales[0].k}`);
});

test('layout: a picture that stays low for long is reported with what helps', () => {
  const film = build(() => {
    const numbers = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
    show(list(numbers, { across: true }));
    for (let i = 0; i < 6; i++) say`${words(8)}`;
  });

  ok(
    film.problems.some(
      ({ what, fix }) => /of the frame's height/.test(what) && /columns: 4/.test(fix),
    ),
    JSON.stringify(film.problems),
  );
});

test('layout: cards in one row are equally high, and stand on one line', () => {
  let cards;
  const film = build(() => {
    cards = [
      box('one'),
      box('two', { sub: 'with more' }),
      box('three', { icon: 'server', sub: 'and more' }),
    ];
    show(row(...cards));
    say`one two`;
  });
  const [plain, withSub, highest] = cards.map((card) => placeAt(film, card, 1));

  near(plain.h, highest.h, 0.5);
  near(withSub.h, highest.h, 0.5);
  near(plain.y, highest.y, 0.5);
});
