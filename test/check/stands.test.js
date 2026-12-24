// What check --story tells of the picture beside what each sentence changes: what an earlier sentence left on the things that this one names.
import { test } from 'node:test';
import { add, box, cells, col, custom, link, list, over, row, say, show, text } from 'onword';
import { stands } from '../../src/check/stands.js';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';

const COLOURS = { colours: { failed: 'red', running: 'green' } };

const inWords = ({ name, since, count, facts, more }) =>
  [
    `${count > 1 ? `${count} × ` : ''}${name}${since ? ` (${since})` : ''}`,
    ...facts.map((fact) => `${fact.text} (${fact.since})`),
    ...(more ? [`${more} more`] : []),
  ].join(', ');

/** What is told, as `sentence: thing, fact (since), ...`. */
const toldOf = (body) =>
  stands(build(body, COLOURS)).map(({ n, things }) => `${n}: ${things.map(inWords).join('; ')}`);

test('stands: a state that a thing has from the start is told once, where it is named first', () => {
  const told = toldOf(() => {
    const client = box('client');
    const worker = list(['job A'], { label: 'worker, stopped', capacity: 2 });
    worker.at('job A').as('failed');
    show(row(client, worker), link(client, worker));
    say`The worker is running, and job A is done.`;
    say`The client waits for the worker.`;
  });
  same(told, ['1: "worker, stopped", "job A" failed (0)']);
});

test('stands: what an earlier sentence changed is told at each sentence that names the thing, until it is taken back', () => {
  const told = toldOf(() => {
    const web = box('web');
    show(row(web, box('mail')));
    say`The program web ${() => web.set({ sub: 'stuck', state: 'no' }).as('failed')}fails all day.`;
    say`Somebody looks at mail.`;
    say`Soon web is running again.`;
    say`This time ${() => web.set({ sub: null, state: null }).as(null)}the sign goes.`;
    say`And web is fine.`;
  });
  same(told, ['3: "web", failed (1), a cross (1), "stuck" (1)']);
});

test('stands: what one sentence changes itself is not told, for the storyboard has it', () =>
  same(
    toldOf(() => {
      const web = box('web');
      show(web);
      say`Here ${() => web.as('failed')}web fails.`;
    }),
    [],
  ));

test('stands: a new picture tells all that is left over from the one before, named or not', () => {
  const told = toldOf(() => {
    const client = box('client');
    const server = box('server');
    const line = link(client, server);
    show(row(client, server), line);
    say`A request ${() => server.set({ state: 'off' })}is lost.`;
    say`Look ${() => show(text('one more question'))}away for a moment.`;
    say`The same ${() => show(row(client, server))}once more from the start.`;
  });
  same(told, ['3: "server", grey (1)']);
});

test('stands: a new name, with the sentence that gave it', () => {
  const told = toldOf(() => {
    const frame = row(box('web'), { label: 'release: revision 1' });
    show(frame);
    say`A release has a number.`;
    say`Now ${() => frame.set({ label: 'release: revision 2' })}it is the next one.`;
    say`This makes revision three.`;
  });
  same(told, ['3: "release: revision 2" (2)']);
});

test('stands: a cut line where both its ends are named', () => {
  const told = toldOf(() => {
    const client = box('client');
    const server = box('server');
    const line = link(client, server);
    show(row(client, server), line);
    say`Here ${() => line.cut()}the line breaks.`;
    say`The client waits.`;
    say`The client asks the server.`;
  });
  same(told, ['3: link from "client" to "server", cut (1)']);
});

test('stands: a crowd by numbers, and equal things as one', () => {
  const told = toldOf(() => {
    const pods = cells(4, { label: 'pods', as: 'running' });
    const machines = [box('machine'), box('machine')];
    show(col(pods, row(...machines)));
    say`Something ${() => {
      pods.at(2).empty();
      for (const one of machines) one.out();
    }}breaks.`;
    say`The pods run on a machine.`;
  });
  same(told, ['2: "pods", 3 running, 1 empty (1); 2 × "machine", pale (1)']);
});

test('stands: web-2 says nothing of web-1', () => {
  const told = toldOf(() => {
    const [one, two] = [box('web-1'), box('web-2')];
    show(row(one, two));
    say`Here ${() => one.as('failed')}something fails.`;
    say`But web-2 is fine.`;
    say`Start web-1 again.`;
  });
  same(told, ['3: "web-1", failed (1)']);
});

test('stands: in a drawing of its own, the coloured words that a sentence says', () => {
  const told = toldOf(() => {
    const gauge = custom({
      w: 400,
      h: 200,
      name: 'gauge',
      state: { high: 0 },
      draw(pen, s) {
        pen.text('disk', 20, 60, { size: 's', align: 'left' });
        if (s.high > 0.5)
          pen.text('memory full', 20, 140, { size: 's', align: 'left', fill: 'red.ink' });
      },
    });
    show(gauge);
    say`Look at it ${() => gauge.to({ high: 1 })}now and here.`;
    say`The gauge has a disk.`;
    say`There is memory again.`;
  });
  same(told, ['3: "gauge", "memory full" failed (1)']);
});

test('stands: at most four facts of a thing', () => {
  const told = toldOf(() => {
    const jobs = list(['a1', 'b1', 'c1', 'd1', 'e1', 'f1'], { label: 'jobs' });
    show(over(jobs));
    say`All of them ${() => jobs.at([1, 6]).as('failed')}fail.`;
    say`The jobs ${() => add(box('you'))}are yours.`;
  });
  same(told, [
    '2: "jobs", "a1" failed (1), "b1" failed (1), "c1" failed (1), "d1" failed (1), 2 more',
  ]);
});
