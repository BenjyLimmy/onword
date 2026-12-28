// board: scenes as patches of the last one, places that stay, ways, what travels, and what cannot be drawn.
import { test } from 'node:test';
import { board, focus, say, show, zoom } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { clearWordsAt, momentsBetween, placeAt, sameBackwards } from '../support/probe.js';

const chain = {
  phone: { at: [1, 1], icon: 'phone', runs: ['send the video', 'call the API'] },
  store: { at: [2, 1], icon: 'folder' },
  API: { at: [1, 2], icon: 'server' },
  database: { at: [2, 2], icon: 'database', holds: ['uploads', 'outbox'] },
  'phone -> store': {},
  'phone -> API': {},
};

/** One board, and what each sentence does to it. */
const filmOf = (things, ...changes) => {
  let made;
  const film = build(() => {
    made = board(things);
    show(made);
    for (const change of changes)
      say`Now ${() => change(made)}it goes on for so many words that all of it is over by now.`;
  });
  return { film, map: made };
};
const toldOf = (things, ...changes) => problemsOf(filmOf(things, ...changes).film);
const middleOf = (box) => [box.x + box.w / 2, box.y + box.h / 2];
/** When the n-th sentence has been said, and all of it is over. */
const endOf = (film, n) => film.lines[n].words.at(-1).end;

test('board: what a patch leaves out stands still, what is new comes, and null goes', () => {
  const { film, map } = filmOf(
    chain,
    (m) => m.to({ file: { card: '42.mp4', in: 'store' } }),
    (m) => m.to({ file: { card: '43.mp4' }, API: { sub: 'busy' } }),
    (m) => m.to({ file: null }),
  );
  const words = [0, 1, 2].map((n) => clearWordsAt(film, endOf(film, n)));
  ok(words[0].includes('42.mp4'));
  ok(words[1].includes('43.mp4') && words[1].includes('busy') && !words[1].includes('42.mp4'));
  ok(!words[2].includes('43.mp4') && words[2].includes('busy'));
  const phones = [0.1, endOf(film, 0), endOf(film, 2)].map((t) =>
    placeAt(film, map.at('phone'), t),
  );
  for (const { x, y } of phones) same([x, y], [phones[0].x, phones[0].y]);
  sameBackwards(film);
});

test('board: a column has its place from the start, for what comes later too', () => {
  const late = { at: [3, 1], runs: ['a long line of a program'] };
  const { film, map } = filmOf(chain, (m) => m.to({ relay: late }));
  const without = filmOf(chain, (m) => m.to({ phone: { ran: 1 } }));
  const { x, w } = placeAt(film, map.at('store'), 0.1);
  same(placeAt(film, map.at('store'), endOf(film, 0)).x, x);
  const relay = placeAt(film, map.at('relay'), endOf(film, 0));
  ok(relay.x > x + w, 'the third column is beside the second');
  ok(relay.x + relay.w <= 1920);
  ok(placeAt(without.film, without.map.at('store'), 0.1).w > w, 'alone, two columns are wider');
});

test('board: a card goes along the arrows, and what it causes changes when it has arrived', () => {
  const things = {
    a: { at: [1, 1] },
    b: { at: [2, 1] },
    c: { at: [3, 1] },
    'a -> b': {},
    'b -> c': {},
    job: { card: 'job', in: 'a' },
  };
  const { film, map } = filmOf(things, (m) => m.to({ job: { in: 'c' }, c: { sub: 'has it' } }));
  const t = 0.1;
  const journey = film.events.find(({ kind }) => kind === 'journey');
  const arrives = journey.t + journey.d;
  const from = placeAt(film, map.at('a'), t);
  const to = placeAt(film, map.at('c'), arrives + 1);
  near(middleOf(placeAt(film, map.at('job'), 0.1))[0], middleOf(from)[0], 1);
  near(middleOf(placeAt(film, map.at('job'), arrives + 0.1))[0], middleOf(to)[0], 1);
  const heights = momentsBetween(journey.t, arrives, 0.1).map(
    (time) => middleOf(placeAt(film, map.at('job'), time))[1],
  );
  for (const y of heights) near(y, heights[0], 1);
  ok(!clearWordsAt(film, arrives - 0.05).includes('has it'), 'not before it is there');
  ok(clearWordsAt(film, arrives + 0.8).includes('has it'));
});

test('board: words that are no thing pass, and are gone', () => {
  const { film } = filmOf(chain, (m) =>
    m.to({ API: { sub: 'heard it' } }, { move: { 'GET /': ['phone', 'API'] } }),
  );
  const journey = film.events.find(({ kind }) => kind === 'journey');
  const half = clearWordsAt(film, journey.t + journey.d / 2);
  ok(half.includes('GET /') && !half.includes('heard it'));
  const after = clearWordsAt(film, journey.t + journey.d + 0.8);
  ok(!after.includes('GET /') && after.includes('heard it'));
});

test('board: jump() is the first scene again, with this patch', () => {
  const { film } = filmOf(
    { ...chain, row: { card: '42 PENDING', in: 'uploads' } },
    (m) => m.to({ row: { card: '42 READY' }, phone: { ran: 2, sub: 'done' } }),
    (m) => m.jump({ row: { card: '43 PENDING' } }),
  );
  const words = clearWordsAt(film, endOf(film, 1));
  ok(words.includes('43 PENDING'));
  ok(!words.includes('done') && !words.includes('42 READY'));
});

test('board: a change off the stage takes no time, and is there when it comes', () => {
  let map;
  const film = build(() => {
    map = board(chain);
    const other = board({ hello: { at: [1, 1] } });
    show(other);
    say`This is ${() => map.to({ file: { card: '42.mp4', in: 'store' } }, { move: { file: 'phone' } })}another picture with some words.`;
    say`Now ${() => show(map)}it comes, with all that has happened on it.`;
  });
  same(problemsOf(film), []);
  same(film.events.filter(({ kind }) => kind === 'journey').length, 0);
  ok(clearWordsAt(film, film.duration - 0.1).includes('42.mp4'));
});

test('board: names of things, lines, rows and ways are taken by mark, focus and zoom', () => {
  const { film } = filmOf(
    { ...chain, row: { card: '42', in: 'uploads' } },
    (m) => m.mark('call the API'),
    (m) => m.mark('outbox'),
    (m) => focus(m.at('phone -> store')),
    (m) => zoom(m.at('database')),
  );
  same(problemsOf(film), []);
  same(film.marks.length, 2);
});

test('board: a focus on one plate leaves the others pale, also while a card moves; what changes is bright', () => {
  const { film, map } = filmOf(
    { a: { at: [1, 1] }, b: { at: [2, 1] }, c: { at: [1, 2] }, x: { card: 'job', in: 'a' } },
    (m) => {
      focus(m.at('c'), { hold: true });
      m.to({ x: { in: 'b' } }, { d: 1.2 });
    },
    (m) => m.to({ b: { sub: 'has it' } }),
  );
  const quietAt = (t) => {
    film.frame(t);
    return Object.fromEntries(['a', 'b', 'c', 'x'].map((name) => [name, map.at(name).s.quiet]));
  };
  const way = film.events.find(({ node, kind }) => node === map.at('x') && kind === 'change');
  same(quietAt(way.t + 0.6), { a: 1, b: 0, c: 0, x: 0 });
  same(quietAt(endOf(film, 0)), { a: 1, b: 0, c: 0, x: 0 });
});

test('board: cards go along with the plate in which they are', () => {
  const { film, map } = filmOf(
    { a: { at: [1, 1] }, x: { card: 'job', in: 'a' }, b: { at: [2, 1] } },
    (m) => m.to({ b: null, a: { at: [2, 1] } }),
  );
  const t = endOf(film, 0);
  near(middleOf(placeAt(film, map.at('x'), t))[0], middleOf(placeAt(film, map.at('a'), t))[0], 1);
});

test('board: code, cells and a drawing of its own stand on it, and change with a patch', () => {
  const angles = [];
  const { film } = filmOf(
    {
      source: { code: 'const a = 1;', at: [1, 1] },
      seats: { cells: 3, of: 12, at: [2, 1] },
      dial: {
        at: [1, 2],
        w: 200,
        h: 200,
        angle: 0,
        draw: (pen, v) => {
          angles.push(v.angle);
          pen.line(100, 100, 100 + 90 * Math.sin(v.angle), 100 - 90 * Math.cos(v.angle), {
            stroke: 'ink',
          });
        },
      },
      level: { bar: 0.2, name: 'full', at: [2, 2] },
    },
    (m) =>
      m.to({
        source: { code: 'const a = 2;' },
        seats: { cells: 9 },
        dial: { angle: 2 },
        level: { bar: 0.8 },
      }),
  );
  same(problemsOf(film), []);
  ok(clearWordsAt(film, film.duration - 0.1).some((word) => word.includes('2')));
  same(Math.max(...angles), 2);
  ok(
    angles.some((v) => v > 0.1 && v < 1.9),
    'its numbers glide',
  );
});

for (const [name, things, change, says] of [
  [
    'words across an edge',
    {
      a: { at: [1, 1], holds: ['x'] },
      w: { words: 'some words', x: 960, y: 300 },
      b: { at: [2, 1] },
    },
    null,
    /the words 'w' lie across the edge of 'a'/,
  ],
  [
    'two things in one place',
    { a: { at: [1, 1], holds: ['x'] }, b: { at: [1, 1], holds: ['y'] } },
    null,
    /"?'?b'? hides 'a'/,
  ],
  [
    'a way to nothing',
    { a: { at: [1, 1] }, 'a -> z': {} },
    null,
    /'a -> z' never comes .* there is no 'z'/,
  ],
  [
    'a card in no place',
    { a: { at: [1, 1] } },
    (m) => m.to({ x: { card: 'job', in: 'z' } }),
    /'x' asks for 'z'/,
  ],
  ['an option that is none', { a: { at: [1, 1], colour: 'red' } }, null, /no option "colour"/],
  [
    'words sent from nowhere',
    { a: { at: [1, 1] } },
    (m) => m.to({}, { move: { hello: 'a' } }),
    /nobody knows from where to where/,
  ],
  [
    'one card that is seen twice',
    { a: { at: [1, 1] }, b: { at: [2, 1] }, 'a -> b': {}, x: { card: 'job', in: 'a' } },
    (m) => m.to({ y: { card: 'job', in: 'b' } }, { move: { y: 'x' } }),
    /'job' stands in two places/,
  ],
  [
    'more than fits',
    Object.fromEntries(
      Array.from({ length: 9 }, (_, i) => [`a long name ${i}`, { at: [i + 1, 1] }]),
    ),
    null,
    /needs \d+ px, and the picture has \d+ px for its columns/,
  ],
])
  test(`board: ${name} is refused`, () => {
    const told = toldOf(things, change ?? ((m) => m.mark(Object.keys(things)[0])));
    ok(
      told.some((text) => says.test(text)),
      told.join('\n'),
    );
  });

test('board: rows and cards stay where they are when small words come to their plate', () => {
  const { film, map } = filmOf({ ...chain, row: { card: '42', in: 'outbox' } }, (m) =>
    m.to({ database: { sub: 'saved', state: 'ok' } }),
  );
  const last = endOf(film, 0);
  ok(clearWordsAt(film, last).includes('saved'));
  for (const name of ['row', 'outbox', 'uploads'])
    near(placeAt(film, map.at(name), last).y, placeAt(film, map.at(name), 0.1).y, 0.5);
});

test('board: a copy that is told apart is no fault', () => {
  same(
    toldOf(
      { a: { at: [1, 1] }, b: { at: [2, 1] }, 'a -> b': {}, x: { card: 'job', in: 'a' } },
      (m) => m.to({ x: { sub: 'sent' }, y: { card: 'job', in: 'b' } }, { move: { y: 'x' } }),
    ),
    [],
  );
});

test('board: ways do not run through what stands between, and keep clear of it', () => {
  const { film, map } = filmOf(
    {
      a: { at: [1, 1], holds: ['x'] },
      b: { at: [2, 1], holds: ['y'] },
      c: { at: [3, 1], holds: ['z'] },
      'a -> c': {},
    },
    (m) => m.mark('b'),
  );
  const way = placeAt(film, map.at('a -> c'), 0.1);
  const b = placeAt(film, map.at('b'), 0.1);
  ok(way.y + way.h > b.y + b.h + 20 || way.y < b.y - 20, 'it goes round');
});

test('board: a way into a row that has only one side free ends beside the way that goes out there', () => {
  let map;
  const film = build(() => {
    map = board({
      phone: { at: [1, 1], icon: 'phone' },
      'your server': { at: [1, 2], sub: 'signs what may be sent', icon: 'server' },
      storage: { at: [3, 1], holds: ['arrivals', 'family'], icon: 'folder' },
      queue: { at: [2, 2] },
      worker: { at: [3, 2], runs: ['check(file)', 'copy(file)', 'done(file)'], icon: 'gear' },
      'phone -> arrivals': {},
      'arrivals -> queue': {},
    });
    show(map);
    say`This is how it is.`;
  });
  same(problemsOf(film), []);
  const [inward, outward] = ['phone -> arrivals', 'arrivals -> queue'].map(
    (key) => map.plan.scenes[0].ways.get(key).points,
  );
  const apart = Math.abs(inward.at(-1)[1] - outward[0][1]);
  ok(apart > 20 && apart < 60, `they are ${apart} px apart`);
});
