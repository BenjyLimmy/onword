// A message that nobody on the way can read.
import { test } from 'node:test';
import { box, link, row, say, show } from 'onword';
import { inspect } from '../../../src/draw/index.js';
import { ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { cueAt, wordsAt } from '../../support/probe.js';

const sending = (options) =>
  build(() => {
    const [client, server] = [box('client'), box('server')];
    const line = link(client, server);
    show(row(client, server), line);
    say`One two ${() => line.send('password', options)}three four five six seven.`;
  });

test('message: a locked one shows a lock and not its words, all the way', () => {
  const open = sending({});
  const locked = sending({ locked: true });
  same(problemsOf(locked), []);
  const underWay = cueAt(open, 0, 'three') + 0.5;
  ok(wordsAt(open, underWay).includes('password'), 'the open one cannot be read');
  for (let t = 0; t < locked.duration; t += 0.05)
    ok(!wordsAt(locked, t).includes('password'), `it can be read at ${t.toFixed(2)} s`);
  const isLock = (item) => item.kind === 'icon' && item.text === 'lock';
  ok(inspect(locked.frame(underWay)).some(isLock), 'there is no lock');
  ok(!inspect(open.frame(underWay)).some(isLock), 'the open one has a lock');
});
