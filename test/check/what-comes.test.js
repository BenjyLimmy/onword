// What check tells about things that stand there before they are spoken of, or come with several others.
import { test } from 'node:test';
import {
  add,
  box,
  cells,
  col,
  custom,
  link,
  list,
  over,
  row,
  say,
  show,
  terminal,
  text,
} from 'onword';
import { examine, verdict } from '../../src/check/index.js';
import { whatComes } from '../../src/check/what-comes.js';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';

const notedIn = (film) => whatComes(film).filter(({ isNoted }) => isNoted);

const namesIn = ({ things }) => things.map(({ name }) => name);

/** The names of what is told of only later. */
const earlyIn = ({ things }) =>
  things.filter(({ silentUntil }) => silentUntil !== null).map(({ name }) => name);

const expectNothingNoted = (body) => same(notedIn(build(body)).map(namesIn), []);

const program = (name) => box(name, { icon: 'cube' });

test('what comes: an opening with things that nobody speaks of yet', () => {
  const film = build(() => {
    const service = box('Service');
    const requests = cells(4, { label: 'requests' });
    const screen = terminal('you');
    show(row(col(service, screen), col(program('web'), requests)), link(service, requests));
    say`The program web is working all day long.`;
    say`Then the Service sends it four requests at the same time.`;
    say`Now you ${() => screen.type('stop web')}stop it with a command.`;
  });
  const [start, ...others] = notedIn(film);

  same([start.isStart, start.isMany, others.length], [true, true, 0]);
  same(namesIn(start).sort(), ['Service', 'requests', 'web', 'you']);
  same(earlyIn(start).sort(), ['Service', 'requests', 'you']);
});

test('what comes: of two things at the start, the one that the first sentence leaves out', () => {
  const film = build(() => {
    const pods = cells(3, { label: 'pods', icon: 'cube' });
    const order = link(box('you', { icon: 'person' }), pods);
    show(row(pods, order.ends[0]), order);
    say`Three pods are running here.`;
    say`Now you ${() => order.send('delete')}delete one of them.`;
  });
  const [start] = notedIn(film);

  same([start.isMany, earlyIn(start)], [false, ['you']]);
  const { silentUntil } = start.things.find(({ name }) => name === 'you');
  same(silentUntil.toFixed(2), film.lines[1].start.toFixed(2));
});

test('what comes: nothing is noted when each thing comes with its sentence', () =>
  expectNothingNoted(() => {
    const pods = cells(3, { label: 'pods', icon: 'cube' });
    const line = row(pods);
    show(line);
    say`Three pods are running here.`;
    say`Now ${() => line.add(box('you', { icon: 'person' }))}you delete one of them.`;
  }));

test('what comes: two things that the first sentence names, and the line between them', () =>
  expectNothingNoted(() => {
    const [browser, server] = [box('browser'), box('server')];
    const wire = link(browser, server);
    show(row(browser, server), wire);
    say`A browser talks to a server.`;
    say`It ${() => wire.send('GET /')}asks for a page.`;
  }));

test('what comes: one thing at the start may be told of later, for something has to stand there', () =>
  expectNothingNoted(() => {
    show(box('scheduler'));
    say`Something has to choose where it goes.`;
    say`That is the work of the scheduler, all day long.`;
  }));

test('what comes: equal things are one, and so are a frame and the thing in it', () =>
  expectNothingNoted(() => {
    const copies = ['web-1', 'web-2', 'web-3'].map(program);
    show(col(...copies, { label: 'node' }));
    say`A node runs three copies of a program.`;
  }));

test('what comes: words and drawings that lie on a part belong to it', () =>
  expectNothingNoted(() => {
    const disc = custom({
      w: 200,
      h: 200,
      name: 'disk',
      draw: (pen) => pen.circle(100, 100, 90, { fill: 'blue' }),
    });
    show(row(over(disc, text('full')), box('web')));
    say`The disk is full, so web stops.`;
  }));

test('what comes: a name that a custom has counts as its name', () => {
  const picture = (name) =>
    custom({ w: 200, h: 200, name, draw: (pen) => pen.rect(0, 0, 200, 200, { fill: 'blue' }) });
  const film = build(() => {
    show(row(picture('balancer'), box('clients')));
    say`Here stands a balancer in the middle.`;
    say`All day long the clients call it.`;
  });

  same(notedIn(film).map(earlyIn), [['clients']]);
});

test('what comes: three things at one word, unless the sentence counts them', () => {
  const opening = (sentence) => () => {
    const line = row(box('kernel'));
    const parts = [box('disk'), terminal('shell'), list(['a', 'b'], { label: 'queue' })];
    show(line);
    say`The kernel is the first to start.`;
    sentence(() => line.add(...parts));
  };
  const many = build(opening((come) => say`Then ${come}the disk, the shell and the queue start.`));
  const [row1, ...others] = notedIn(many);

  same([row1.isStart, row1.isMany, others.length], [false, true, 0]);
  same(namesIn(row1).sort(), ['disk', 'queue', 'shell']);
  expectNothingNoted(opening((come) => say`Then ${come}three other parts start, each with a job.`));
});

test('what comes: an empty screen that is used only much later', () => {
  const film = build(() => {
    const line = row(box('web'));
    const screen = terminal('log');
    show(line);
    say`Here web runs.`;
    say`It ${() => line.add(screen)}serves a page to each of its many visitors.`;
    say`It has done so since the day on which it was started.`;
    say`Every visit ${() => screen.print('200 OK')}is written down.`;
  });
  const [late] = notedIn(film);

  same([late.isStart, late.isMany, earlyIn(late)], [false, false, ['log']]);
});

test('what comes: a new picture of things that were there before brings nothing', () => {
  const film = build(() => {
    const [disk, shell, queue] = ['disk', 'shell', 'queue'].map((name) => box(name));
    const line = row(disk);
    show(line);
    say`This is the disk.`;
    say`The shell ${() => line.add(shell)}reads from it.`;
    say`The queue ${() => line.add(queue)}holds what waits.`;
    say`Together ${() => show(col(queue, row(shell, disk)))}they are all that is needed.`;
  });

  same(notedIn(film).length, 0);
  same(whatComes(film).map(namesIn), [['disk'], ['shell'], ['queue']]);
});

test('what comes: a film without a sentence has nothing to tell', () =>
  same(whatComes(build(() => show(row(box('a'), box('b'), terminal())))), []));

test('what comes: it refuses nothing', () => {
  const crowded = build(() => {
    const parts = [box('kernel'), terminal('shell'), list(['a'], { label: 'queue' })];
    show(row(...parts));
    say`The kernel starts first of all.`;
    say`The shell ${() => parts[1].print('ready')}and the queue ${() => parts[2].push('b')}come after it, one by one.`;
    add();
  });
  const found = examine(crowded);

  ok(found.comes.some(({ isNoted }) => isNoted));
  same(verdict({ ...found, problems: [], findings: [] }).problems, []);
  ok(
    !found.problems
      .concat(found.findings)
      .some(({ what, text: said }) => /at once/.test(what ?? said)),
  );
});
