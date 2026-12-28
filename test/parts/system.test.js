// system: columns and levels, lines that run, what dies, what is sent, and what cannot be drawn.
import { test } from 'node:test';
import { col, say, show, system, text } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, everyProblem, problemsOf } from '../support/build.js';
import {
  bottom,
  clearWordsAt,
  cueAt,
  drawnFor,
  momentsBetween,
  placeAt,
  propAt,
  right,
  sameBackwards,
  textsAt,
} from '../support/probe.js';
import { textNamed } from '../support/screen.js';

const queue = { icon: 'queue', holds: 2 };
const worker = { icon: 'gear', holds: 1 };
const PostgreSQL = { icon: 'database', holds: { uploads: 'PENDING' } };
const sends = () =>
  system(
    'it sends the job',
    {
      API: { icon: 'server', runs: ['BEGIN', 'UPDATE uploads', 'COMMIT', 'queue.send(job)'] },
      PostgreSQL,
      queue,
      worker,
    },
    { ways: { 'UPDATE uploads': 'uploads', 'queue.send(job)': 'queue', queue: 'worker' } },
  );
const saves = () =>
  system(
    'it saves the job',
    {
      API: { icon: 'server', runs: ['BEGIN', 'UPDATE uploads', 'INSERT INTO outbox', 'COMMIT'] },
      PostgreSQL,
      queue,
      worker,
    },
    { ways: { 'UPDATE uploads': 'uploads', queue: 'worker' } },
  );
const NAMES = ['API', 'PostgreSQL', 'queue', 'worker'];

/** One system, and what the words of one sentence do to it. */
const filmOf = (make, ...changes) => {
  let made;
  const film = build(() => {
    made = make();
    show(made);
    for (const change of changes)
      say`Now ${() => change(made)}it goes on for so many words that all of it is over.`;
  });
  return { film, made };
};
const toldOf = (make, ...changes) => problemsOf(filmOf(make, ...changes).film);
const jobsAt = (film, t) => clearWordsAt(film, t).filter((word) => word === 'job').length;

/** The two designs: one alone, then the other under it, which gets a place and a thing and carries the job on. */
const filmOfBoth = () => {
  let a;
  let b;
  const film = build(() => {
    a = sends();
    b = saves();
    show(a);
    say`First ${() => a.run('UPDATE uploads', 'UPLOADED')}it writes one row and then ${() => a.at('API').set({ state: 'no' })}it dies at once.`;
    say`Now ${() => show(col(a, b))}we do it in another way and look at both of them.`;
    say`Here ${() => {
      b.add('outbox', { in: 'PostgreSQL', from: 'INSERT INTO outbox' });
      b.run('INSERT INTO outbox', 'job');
    }}the job is a row in a table of its own there.`;
    say`Then ${() => b.add('relay', { icon: 'loop', between: ['outbox', 'queue'] })}comes a second program that looks ${() => b.send('job', ['outbox', 'relay', 'queue'])}for the job and brings it on.`;
    say`The worker ${() => b.send('job', ['queue', 'worker'])}takes it and all is well again for both of them.`;
  });
  return { film, a, b };
};

/** A program dies between two of its lines, and a fresh one does the same work again. */
const filmOfTwice = () =>
  filmOf(
    () =>
      system(
        'it sends before it marks',
        {
          PostgreSQL: { icon: 'database', holds: { outbox: 'job' } },
          relay: { icon: 'loop', runs: ['SELECT job', 'queue.send(job)', 'UPDATE outbox'] },
          queue,
        },
        { ways: { outbox: 'relay', 'queue.send(job)': 'queue', 'UPDATE outbox': 'outbox' } },
      ),
    (x) => {
      x.run('SELECT job');
      x.send('job', ['outbox', 'relay'], { copy: true });
    },
    (x) => x.run('queue.send(job)', 'job'),
    (x) => x.at('relay').set({ state: 'no' }),
    (x) => x.at('relay').reset(),
    (x) => {
      x.run('SELECT job');
      x.send('job', ['outbox', 'relay'], { copy: true });
    },
    (x) => x.run('queue.send(job)', 'job'),
    (x) => x.run('UPDATE outbox', 'SENT'),
  );

/** Two workers in one thing, each with a way of its own to the file, which passes under a store. */
const filmOfWorkers = () =>
  filmOf(
    () =>
      system(
        'one name for the file',
        {
          queue: { icon: 'queue', holds: 1 },
          workers: { icon: 'gear', holds: { 'worker 1': null, 'worker 2': null } },
          PostgreSQL,
          S3: { icon: 'folder', holds: { '720p.mp4': null } },
        },
        {
          ways: {
            queue: ['worker 1', 'worker 2'],
            workers: 'uploads',
            'worker 1': '720p.mp4',
            'worker 2': '720p.mp4',
          },
        },
      ),
    (x) => x.send('job', ['queue']),
    (x) => x.send('job', ['queue', 'worker 1'], { copy: true }),
    (x) => x.send('DONE', ['worker 1', 'uploads']),
    (x) => x.send('video', ['worker 1', '720p.mp4']),
    (x) => x.at('worker 1').set({ state: 'no' }),
    (x) => x.send('job', ['queue', 'worker 2']),
    (x) => x.send('video', ['worker 2', '720p.mp4']),
  );
const SCENES = {
  'two designs': filmOfBoth,
  'a crash and a fresh start': filmOfTwice,
  'two workers': filmOfWorkers,
};

test('system: alone it keeps 40 px from the sides; two of them share the height, and nothing is told', () => {
  const { film, a, b } = filmOfBoth();
  same(problemsOf(film), []);

  const alone = placeAt(film, a, 1);
  near(alone.x, 40, 0.1);
  near(right(alone), 1880, 0.1);
  const [above, below] = [a, b].map((one) => placeAt(film, one, film.duration));
  near(above.y, 40, 0.1);
  near(above.h, below.h, 0.1);
  ok(below.y - bottom(above) >= 20, `${below.y - bottom(above)} px between them`);
  ok(bottom(below) <= 1016.1, `it ends at ${bottom(below)}`);
});

test('system: the lower one comes only when the upper one has given the room', () => {
  const { film, a, b } = filmOfBoth();
  for (const t of momentsBetween(0, film.duration, 0.05)) {
    const [above, below] = [a, b].map((one) => placeAt(film, one, t));
    if (below.here > 0.05)
      ok(bottom(above) <= below.y + 6, `at ${t.toFixed(2)} s it is in the way`);
  }
});

test('system: what has one name in two of them has one x and one width, from the first frame to the last', () => {
  const { film, a, b } = filmOfBoth();
  for (const name of NAMES) {
    const own = placeAt(film, a.at(name), 0);
    for (const t of momentsBetween(0, film.duration, 0.1))
      for (const one of [a, b]) {
        const place = placeAt(film, one.at(name), t);
        if (place.here < 0.02) continue;
        near(place.x, own.x, 0.1, `x of ${name} at ${t.toFixed(1)} s`);
        near(place.w, own.w, 0.1, `width of ${name} at ${t.toFixed(1)} s`);
      }
  }
});

test('system: words stay 42 px high or higher, also in two of them under each other', () => {
  const { film } = filmOfBoth();
  for (const t of momentsBetween(0, film.duration, 0.25))
    for (const { text: words, size } of textsAt(film, t))
      ok(size >= 41.9, `"${words}" is ${size} px high at ${t.toFixed(2)} s`);
});

for (const [name, make] of Object.entries(SCENES))
  test(`system: no word is covered by what is on its way, and no two words lie on each other: ${name}`, () => {
    const { film } = make();
    same(problemsOf(film), []);
    for (const t of momentsBetween(0, film.duration, 1 / 30)) {
      const texts = textsAt(film, t).filter(({ alpha }) => alpha > 0.4);
      for (const [i, p] of texts.entries())
        for (const q of texts.slice(i + 1)) {
          const wide = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0);
          const high = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0);
          ok(wide < 4 || high < 4, `"${p.text}" and "${q.text}" at ${t.toFixed(2)} s`);
        }
    }
  });

test('system: all names stand on one line, beside their signs, or all under them where the width has no room', () => {
  const middleOf = (film, words) => {
    const { y0, y1, x0 } = textNamed(film, 1, words);
    return { y: (y0 + y1) / 2, x: x0 };
  };
  for (const [make, names] of [
    [filmOfTwice, ['PostgreSQL', 'relay', 'queue']],
    [filmOfWorkers, ['queue', 'workers', 'PostgreSQL', 'S3']],
  ]) {
    const { film, made } = make();
    const [first, ...others] = names.map((name) => middleOf(film, name));
    for (const { y } of others) near(y, first.y, 0.5);
    for (const name of names)
      ok(
        middleOf(film, name).x > placeAt(film, made.at(name), 1).x + 60,
        `the sign of ${name} does not stand at its left`,
      );
  }

  const { film } = filmOf(
    () => {
      const made = saves();
      made.add('outbox', { in: 'PostgreSQL', from: 'INSERT INTO outbox' });
      made.add('relay', { icon: 'loop', between: ['outbox', 'queue'] });
      return made;
    },
    () => {},
  );
  const [api, store, ...under] = ['API', 'PostgreSQL', 'relay', 'queue', 'worker'].map((name) =>
    middleOf(film, name),
  );
  near(api.y, store.y, 0.5);
  for (const { y } of under) near(y, under[0].y, 0.5);
  ok(under[0].y > api.y + 40, 'they do not stand under their signs');
});

test('system: with few lines it is about 80 % of the picture high, and its words are no larger for it', () => {
  for (const make of [filmOfTwice, filmOfWorkers]) {
    const { film, made } = make();
    near(placeAt(film, made, 1).h, 864, 1);
    for (const { text: words, size } of textsAt(film, 1))
      ok(size <= 48 * 1.4 + 0.1, `"${words}" is ${size} px high`);
  }
});

test('system: ways that pass under a store have the lowest levels, each its own, and what is sent is seen round the corner', () => {
  const { film, made } = filmOfWorkers();
  const middleOf = (name) => {
    const { y, h } = placeAt(film, made.at(name), 1);
    return y + h / 2;
  };
  const [row, one, two, file] = ['uploads', 'worker 1', 'worker 2', '720p.mp4'].map(middleOf);
  ok(row < one && one < two, `the row is at ${row}, the workers at ${one} and ${two}`);
  near(file, two, 6);
  near(placeAt(film, made.at('queue').at(1), 1).y, placeAt(film, made.at('worker 1'), 1).y, 12);

  const left = placeAt(film, made.at('S3'), 1).x;
  const between = momentsBetween(cueAt(film, 3, 'it'), cueAt(film, 4, 'it'), 1 / 60)
    .flatMap((t) => textsAt(film, t).filter(({ text: words }) => words === 'video'))
    .filter(({ y0, y1 }) => (y0 + y1) / 2 > one + 20 && (y0 + y1) / 2 < two - 20);
  ok(between.length > 3, `it is seen on its way down in ${between.length} frames`);
  for (const { x1 } of between) ok(x1 < left, `it goes down behind the edge at ${left}: ${x1}`);
});

test('system: the face of a program that runs is that of a terminal, and one that died has none', () => {
  const dies = (x) => x.at('API').set({ state: 'no' });
  const { film } = filmOf(sends, (x) => x.run('BEGIN'), dies);
  const facesAt = (t) => {
    const within = (list) =>
      list.flatMap((op) => {
        if (op[0] !== 'g') return [];
        return op[9] === 'terminal' ? [inspect([op])] : within(op[11]);
      });
    return within(film.frame(t));
  };
  const words = (face) => face.filter(({ kind }) => kind === 'text').map((item) => item.text);

  const [face, ...others] = facesAt(cueAt(film, 1, 'it') - 0.1);
  same(others.length, 0);
  same(words(face), ['BEGIN', 'UPDATE uploads', 'COMMIT', 'queue.send(job)']);
  const [ground, lit] = face.filter(({ kind }) => kind === 'rect');
  same(ground.fill, 'ground');
  const begin = face.find((item) => item.text === 'BEGIN');
  ok(lit.y0 < begin.y0 && lit.y1 > begin.y1, 'the line that runs is not lit');
  same(facesAt(film.duration).flatMap(words), []);
});

test('system: a frame is the same whichever was asked for before it', () => {
  sameBackwards(filmOfBoth().film);
});

test('system: a place stands level with the line that writes to it, and with the thing that it leads to', () => {
  const { film, made } = filmOf(sends, () => {});
  const middleOf = (thing) => {
    const { y, h } = placeAt(film, thing, 0);
    return y + h / 2;
  };
  const line = (words) => {
    const { y0, y1 } = textNamed(film, 0, words);
    return (y0 + y1) / 2;
  };

  near(middleOf(made.at('uploads')), line('UPDATE uploads'), 6);
  near(middleOf(made.at('queue').at(1)), line('queue.send(job)'), 6);
  near(middleOf(made.at('worker').at(1)), line('queue.send(job)'), 6);
  ok(
    bottom(placeAt(film, made.at('PostgreSQL'), 0)) < line('queue.send(job)') - 10,
    'the way under the store is not free',
  );
});

test('system: a line that runs has run all before it, and what it writes comes only into the place where its way leads', () => {
  const { film, made } = filmOf(sends, (x) => x.run('UPDATE uploads', 'UPLOADED'));
  const end = cueAt(film, 0, 'it') + 2;

  same(propAt(film, made.at('API'), 'ran', 0), 0);
  near(propAt(film, made.at('API'), 'ran', end), 2, 0.001);
  same(clearWordsAt(film, end).filter((word) => word === 'UPLOADED').length, 1);
  same(propAt(film, made.at('uploads'), 'content', end), 'UPLOADED');
  same(propAt(film, made.at('queue').at(1), 'content', end) ?? null, null);
});

test('system: what is dead loses what it works on; what others hold stays, and it runs nothing more', () => {
  const { film, made } = filmOf(
    sends,
    (x) => x.send('/complete', ['API']),
    (x) => x.run('UPDATE uploads', 'UPLOADED'),
    (x) => x.at('API').set({ state: 'no' }),
  );
  const words = clearWordsAt(film, film.duration);
  ok(!words.includes('/complete'), 'the request outlives it');
  ok(words.includes('UPLOADED'), 'the row is gone');
  near(propAt(film, made.at('API'), 'ran', film.duration), 2, 0.001);

  const dies = (x) => x.at('API').set({ state: 'no' });
  same(
    toldOf(sends, dies, (x) => x.run('COMMIT')),
    ['"API" is dead'],
  );
  same(
    toldOf(sends, dies, (x) => x.send('/again', ['API'])),
    ['"API" is dead'],
  );
});

test('system: a way that comes from the dead or leads to them is dashed, and of two on one line one is drawn', () => {
  const { film, made } = filmOfTwice();
  /** Each way that is seen, by the ends that it was given: whether it is pale and dashed. */
  const waysAt = (t) =>
    made.ways.flatMap((way) => {
      const strokes = drawnFor(film, way, t).filter(({ alpha }) => alpha > 0.5);
      if (!strokes.length) return [];
      const name = `${way.from.name} > ${way.to.name}`;
      return [[name, strokes.some(({ stroke }) => stroke === 'faint')]];
    });
  const dies = cueAt(film, 2, 'it');
  same(waysAt(dies - 0.1), [
    ['outbox > relay', false],
    ['queue.send(job) > queue', false],
    ['UPDATE outbox > outbox', false],
  ]);
  same(waysAt(dies + 1), [
    ['outbox > relay', true],
    ['queue.send(job) > queue', false],
  ]);
});

test('system: a fresh one has run nothing, and the rest is as it was', () => {
  const { film, made } = filmOf(
    sends,
    (x) => x.run('UPDATE uploads', 'UPLOADED'),
    (x) => x.at('API').set({ state: 'no' }),
    (x) => x.at('API').reset(),
  );
  same(problemsOf(film), []);
  same(propAt(film, made.at('API'), 'ran', film.duration), 0);
  same(propAt(film, made.at('uploads'), 'content', film.duration), 'UPLOADED');
});

test('system: what is sent is in one place or on its way, and never in two', () => {
  const { film } = filmOf(
    sends,
    (x) => x.send('job', ['queue']),
    (x) => x.send('job', ['queue', 'worker']),
  );
  const [comes, goes] = [cueAt(film, 0, 'it') + 0.6, film.duration];
  for (const t of momentsBetween(comes, goes)) {
    const count = textsAt(film, t).filter((item) => item.text === 'job').length;
    ok(count <= 1, `it is there ${count} times at ${t.toFixed(3)} s`);
  }
  same(jobsAt(film, goes), 1);
});

test('system: a copy stays in the first place, and a queue takes as many as it has places', () => {
  const twice = (x) => x.run('queue.send(job)', 'job');
  const { film } = filmOf(sends, twice, twice);
  same(problemsOf(film), []);
  same(jobsAt(film, film.duration), 2);
  same(toldOf(sends, twice, twice, twice), ["'queue' is full: it holds 2"]);

  const copied = filmOf(sends, twice, (x) => x.send('job', ['queue', 'worker'], { copy: true }));
  same(jobsAt(copied.film, copied.film.duration), 2);
});

test('system: what is added has its room from the start: a store grows, and nothing else moves', () => {
  const { film, made } = filmOf(saves, (x) =>
    x.add('outbox', { in: 'PostgreSQL', from: 'INSERT INTO outbox' }),
  );
  const store = made.at('PostgreSQL');
  const [before, after] = [0, film.duration].map((t) => placeAt(film, store, t));
  ok(after.h > before.h + 40, `it grows from ${before.h} to ${after.h}`);
  for (const name of ['API', 'queue', 'worker'])
    same(placeAt(film, made.at(name), film.duration), placeAt(film, made.at(name), 0));
  ok(textNamed(film, film.duration, 'outbox').y1 < bottom(after), 'the new name stands below it');
});

test('system: a dead place shows it in its row, and its neighbour goes on', () => {
  const two = () =>
    system(
      'two workers',
      { queue, workers: { icon: 'gear', holds: { one: null, two: null } } },
      { ways: { queue: ['one', 'two'] } },
    );
  const { film, made } = filmOf(
    two,
    (x) => x.send('job', ['queue']),
    (x) => x.send('job', ['queue', 'one']),
    (x) => x.at('one').set({ state: 'no' }),
  );
  same(problemsOf(film), []);
  same(jobsAt(film, film.duration), 0);
  same(propAt(film, made.at('two'), 'state', film.duration) ?? null, null);
});

/** The same four lines in another order: where the job is sent, and when the row is written. */
const inOrder = (runs) =>
  system(
    'in this order',
    { API: { icon: 'server', runs }, PostgreSQL, queue, worker },
    { ways: { 'UPDATE uploads': 'uploads', 'queue.send(job)': 'queue', queue: 'worker' } },
  );
const ORDERS = [
  ['queue.send(job)', 'BEGIN', 'UPDATE uploads', 'COMMIT'],
  ['BEGIN', 'queue.send(job)', 'UPDATE uploads', 'COMMIT'],
  ['BEGIN', 'UPDATE uploads', 'queue.send(job)', 'COMMIT'],
  ['BEGIN', 'UPDATE uploads', 'COMMIT', 'queue.send(job)'],
];

test('system: the way of a line is led below a store that stands in it, in every order of the lines', () => {
  for (const runs of ORDERS) {
    const { film, made } = filmOf(
      () => inOrder(runs),
      (one) => one.send('job', ['API', 'queue']),
    );
    same(problemsOf(film), [], runs[0]);
    const store = placeAt(film, made.at('PostgreSQL'), 0.1);
    const journey = film.events.find(({ kind }) => kind === 'journey');
    const below = momentsBetween(journey.t, journey.t + journey.d, 0.1)
      .map((t) => {
        const job = film.drawn(t).find(({ node }) => node.def.name === 'parcel')?.node;
        return job && placeAt(film, job, t);
      })
      .filter((one) => one && one.x + one.w / 2 > store.x && one.x + one.w / 2 < right(store));
    ok(below.length > 3, `${runs[0]}: it is not seen on its way`);
    for (const { y } of below) ok(y > bottom(store) - 4, `${runs[0]}: it goes through the store`);
  }
});

test('system: orders that follow each other in one col() keep all columns where they are', () => {
  const made = [];
  const film = build(() => {
    made.push(...ORDERS.map(inOrder));
    const all = col(made[0]);
    show(all);
    for (const [i, next] of made.slice(1).entries())
      say`Now ${() => all.swap(made[i], next)}the next order of the lines is here to be looked at.`;
  });
  same(problemsOf(film), []);
  const xs = made.map((one, i) => {
    const t = i ? film.lines[i - 1].words.at(-1).end : 0.1;
    return NAMES.map((name) => Math.round(placeAt(film, one.at(name), t).x));
  });
  for (const own of xs) same(own, xs[0]);
});

test('system: a system stands under a title that is a text, as large as the rest allows', () => {
  let one;
  const film = build(() => {
    one = sends();
    show(col(text('what can go wrong'), one));
    say`It is all there and stands for a while.`;
  });
  same(problemsOf(film), []);
  ok(bottom(placeAt(film, one, 1)) <= 1016.1, 'it goes down into the captions');
});

test('system: a name can be a path, and one that occurs twice has to be', () => {
  const zones = () =>
    system(
      'two zones',
      { a: { holds: { API: 'on' } }, b: { holds: { API: 'on' } } },
      { ways: { 'a/API': 'b/API' } },
    );
  const { film, made } = filmOf(zones, (x) => x.at('b/API').to('off'));
  same(problemsOf(film), []);
  same(propAt(film, made.at('b/API'), 'content', film.duration), 'off');
  same(
    toldOf(zones, (x) => x.at('API').to('off')),
    [`'API' is in system "two zones" 2 times`],
  );
});

const WIDE = 'a line of code that is much too long to stand beside others';
const REFUSED = {
  'a wrong name where one points': [
    () => sends(),
    (x) => x.mark('uplods'),
    /has no piece 'uplods'/,
    /it has 'uploads'/,
  ],
  'a name that is not there': [
    () => sends(),
    (x) => x.at('uplods').to('x'),
    /has no 'uplods'/,
    /it has 'uploads'/,
  ],
  'an x that has no place to go': [
    () => sends(),
    (x) => x.run('COMMIT', 'x'),
    /no way leads from 'COMMIT'/,
    /ways: \{ 'COMMIT'/,
  ],
  'a way that is not there': [
    () => sends(),
    (x) => x.send('job', ['uploads', 'worker']),
    /no way leads from 'uploads' to 'worker'/,
    /'uploads': 'worker'/,
  ],
  'more than the width has room for': [
    () => system('wide', { a: { runs: [WIDE] }, b: { runs: [WIDE] } }, { ways: { a: 'b' } }),
    () => {},
    /needs \d+ px, and the picture is 1840 px wide/,
    /'a' \(\d+ px\)/,
  ],
  'a way through a thing': [
    () =>
      system(
        'through',
        { a: { runs: ['one', 'two'] }, b: { runs: ['one', 'two'] }, c: { holds: 1 } },
        { ways: { a: 'c' } },
      ),
    () => {},
    /the way from 'a' to 'c' runs through "b"/,
    /in the order in which/,
  ],
  'a thing with nothing to it': [
    () => system('idle', { a: { runs: ['one'] }, b: { icon: 'server' } }),
    () => {},
    /"b" holds nothing, runs nothing/,
    /give it holds or runs/,
  ],
  'a system that shows nothing': [
    () => system('boxes', { a: {}, b: {}, c: {} }, { ways: { a: 'b', b: 'c' } }),
    () => {},
    /nothing in system "boxes" shows what it holds/,
    /graph\(\)/,
  ],
  'two ways on one stretch': [
    () =>
      system(
        'knot',
        { store: { holds: { row: 'x' } }, app: { runs: ['read', 'work', 'write'] } },
        { ways: { row: 'read', write: 'row' } },
      ),
    () => {},
    /run over each other/,
    /lead to the whole thing/,
  ],
  'an option of a thing that is none': [
    () => system('typo', { a: { run: ['one'] }, b: { holds: 1 } }, { ways: { a: 'b' } }),
    () => {},
    /'a' in system\(\) has no option "run"/,
    /"runs"/,
  ],
};
for (const [name, [make, change, what, fix]] of Object.entries(REFUSED))
  test(`system: ${name} is refused, with what to write`, () => {
    const { film } = filmOf(make, change);
    everyProblem(film);
    const told = film.problems.find((problem) => what.test(problem.what));
    ok(told, `it says ${film.problems.map((problem) => problem.what).join(' | ') || 'nothing'}`);
    ok(fix.test(told.fix), `the repair is: ${told.fix}`);
  });
