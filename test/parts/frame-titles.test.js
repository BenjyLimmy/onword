// Titles of frames: how large they are, and how one becomes another.
import { test } from 'node:test';
import { box, cells, col, link, list, row, say, show } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { wayAt } from '../support/links.js';
import { bottom, momentsBetween, placeAt, textsAt } from '../support/probe.js';
import { expectAmong } from '../support/problems.js';
import { textNamed } from '../support/screen.js';
import { toldBy } from '../support/told.js';

const LEAST_PX = 40;

/** The size of a title, in px of a picture at 100 %. */
const titleSize = (film, title, t = 1) => {
  const anyBox = film.nodes.find((node) => node.def.name === 'box');
  return textNamed(film, t, title).size / placeAt(film, anyBox, t).k;
};

/** A film that shows one picture and changes nothing. */
const filmOf = (makePicture) =>
  build(() => {
    show(makePicture());
    say`One two three.`;
  });

const twoBoxes = (options) => row(box('one'), box('two'), options);

test('title: beside each other they are equal, as large as the frame with least room allows', () => {
  const film = filmOf(() =>
    row(
      twoBoxes({ label: 'node' }),
      row(box('x', { size: 's' }), { label: 'a rather long title here' }),
    ),
  );
  const [wide, narrow] = ['node', 'a rather long title here'].map((title) =>
    titleSize(film, title),
  );
  ok(
    Math.abs(narrow - LEAST_PX) < 0.1 && Math.abs(wide - LEAST_PX) < 0.1,
    `beside a frame that has no room: ${wide} and ${narrow}`,
  );
});

test('title: alone it is as large as its frame has room for, and the picture stays as it is', () => {
  const [large, small] = [{}, { size: 's' }].map((options) =>
    filmOf(() => col(twoBoxes({ label: 'node', ...options }))),
  );
  ok(titleSize(large, 'node') > 44, `alone ${titleSize(large, 'node')}`);
  ok(Math.abs(titleSize(small, 'node') - LEAST_PX) < 0.1, `small ${titleSize(small, 'node')}`);
  same(large.scales[0], small.scales[0], 'the picture');
});

test('title: it is never larger than the title of the frame round it', () => {
  const outer = 'a title that needs all the room there is in it';
  const film = filmOf(() => col(twoBoxes({ label: 'node' }), { label: outer }));
  ok(titleSize(film, 'node') <= titleSize(film, outer), 'larger than the outer one');
});

test('title: with a size it is larger, and its strip grows with it', () => {
  let frame;
  let one;
  const film = filmOf(() => {
    one = box('one');
    frame = col(one, { label: 'node', size: 'xl' });
    return row(frame, box('two'));
  });
  same(problemsOf(film), []);
  ok(titleSize(film, 'node') > 60, `it is ${titleSize(film, 'node')}`);
  const strip = placeAt(film, one, 1).y - placeAt(film, frame, 1).y;
  ok(strip > 110, `its strip is ${strip} px high`);
});

test('title: a size without a label is told', () => {
  const film = filmOf(() => col(box('one'), box('two'), { size: 'l' }));
  expectAmong(toldBy(film), /no size without a label/);
});

test('title: it takes its least size where a message would run over the larger one', () => {
  const filmThat = ({ sends }) =>
    build(() => {
      const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
      const line = link(a, c);
      show(col(a, row(b, c, { label: 'a node of it' })), line);
      say`One ${() => sends && line.send('GET /cart')}two three four five six.`;
    });
  const [without, withMessage] = [filmThat({ sends: false }), filmThat({ sends: true })];
  ok(titleSize(without, 'a node of it') > LEAST_PX, 'without a message it is not larger');
  near(titleSize(withMessage, 'a node of it'), LEAST_PX, 0.1);
  same(problemsOf(withMessage), []);
});

test('title: frames that are seen together and stand equally deep have one size, also when one is in a row of its own, or in another frame', () => {
  const sizesOnScreen = (film, ...titles) =>
    titles.map((title) => Math.round(textNamed(film, 1, title).size * 10) / 10);

  const inRows = filmOf(() => {
    const first = row(box('a'), { label: 'node 1' });
    const second = row(box('a'), { label: 'node 2' });
    const third = row(box('a'), box('b'), box('c'), { label: 'node 3' });
    const long = col(box('x', { size: 's' }), { label: 'a long name for it' });
    return col(row(first, second), row(third), row(long));
  });
  const [first, ...others] = sizesOnScreen(
    inRows,
    'node 1',
    'node 2',
    'node 3',
    'a long name for it',
  );
  same(others, [first, first, first]);

  const inFrames = filmOf(() => {
    const wide = row(box('a'), box('b'), box('c'), { label: 'pod 1' });
    const narrow = row(box('d', { size: 's' }), { label: 'pod number 2' });
    return row(col(wide, { label: 'node 1' }), col(narrow, { label: 'node 2' }));
  });
  const [pod1, pod2] = sizesOnScreen(inFrames, 'pod 1', 'pod number 2');
  const [node1, node2] = sizesOnScreen(inFrames, 'node 1', 'node 2');
  same([pod1, node1], [pod2, node2]);
  ok(pod1 <= node1, 'a frame has a larger title than the one round it');
});

test('title: when it changes the words with which both begin stay in place, and so does the end of a line above it', () => {
  let line;
  const film = build(() => {
    const controller = box('controller');
    const pods = cells(3, { columns: 3 });
    const set = row(box('web:1.5', { size: 's' }), pods, { label: 'set' });
    line = link(controller, set);
    show(col(row(box('x'), controller), set), line);
    say`One ${() => {
      line.send('+1');
      pods.at(1).fill();
    }}two three four five six seven eight. ${() => set.set({ label: 'set, which is kept for later' })}Now two three four five six.`;
  });

  const change = film.cues[1].t;
  const { x0 } = textNamed(film, change - 0.2, 'set');
  let hasChanged = false;
  for (const t of momentsBetween(change - 0.1, change + 0.8)) {
    const texts = textsAt(film, t);
    hasChanged ||= texts.some((item) => /kept/.test(item.text));
    const common = texts.filter((item) => item.text.startsWith('set'));
    same(common.length, 1, `the common word at ${t.toFixed(2)}:`);
    near(common[0].alpha, 1, 0.01);
    near(common[0].x0, x0, 0.6, `it begins at, ${t.toFixed(2)}:`);
  }
  ok(hasChanged, 'the title never changes');

  const endAt = (t) => wayAt(film, line, t).at(-1);
  const before = endAt(change - 0.1);
  for (const t of momentsBetween(change, film.duration - 0.1, 0.1))
    for (const i of [0, 1])
      near(endAt(t)[i], before[i], 1, `the end of the line at ${t.toFixed(2)}:`);
});

test('title: another one comes when the old one is gone, at the same left edge, and never outside its frame', () => {
  const MARGIN_PX = 40;
  const [old, fresh] = ['node', 'a machine that is gone'];

  let frame;
  const film = build(() => {
    frame = row(box('a'), box('b'), { label: old });
    show(frame);
    say`One two ${() => frame.set({ label: fresh })}three four five.`;
  });

  const change = film.cues[0].t;
  let seen = 0;
  for (const t of momentsBetween(change - 0.1, change + 0.8)) {
    const titles = textsAt(film, t).filter((item) => [old, fresh].includes(item.text));
    ok(titles.length < 2, `both at ${t.toFixed(2)}`);
    if (!titles.length) continue;
    seen += 1;
    const { x, k } = placeAt(film, frame, t);
    near(titles[0].x0, x + MARGIN_PX * k, 0.6, `at ${t.toFixed(2)}`);
  }
  ok(seen > 40, `a title is there for ${seen} frames`);
});

test('frame: a label stands under its part when lines come from above', () => {
  let sent;
  let got;
  const film = build(() => {
    sent = list(['1', '2'], { across: true, label: 'sent' });
    got = list(['1', '2'], { across: true, label: 'got' });
    show(col(sent, got), link(sent, got));
    say`One two.`;
  });
  const [above, under] = ['sent', 'got'].map((label) => textNamed(film, 0.5, label).y0);
  ok(
    above < placeAt(film, sent, 0.5).y && under > bottom(placeAt(film, got, 0.5)),
    `${above} ${under}`,
  );
});
