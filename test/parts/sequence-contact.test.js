// sequence: what a message does to the machine that it comes to.
import { test } from 'node:test';
import { box, say, sequence, show } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { journeyOf, propAt } from '../support/probe.js';

test('sequence: a message that ends its receiver strikes it: faster and faster, and the head is another in that frame', () => {
  const ends = {
    'an outline': (x) => x.set({ state: 'ghost' }),
    failed: (x) => x.set({ state: 'no' }),
  };
  for (const [name, end] of Object.entries(ends)) {
    const made = {};
    made.film = build(() => {
      Object.assign(made, { a: box('kubelet'), b: box('web', { as: 'good' }) });
      const talk = sequence([made.a, made.b]);
      show(talk);
      say`One ${() => {
        made.kill = talk.message(made.a, made.b, 'kill', { as: 'bad' });
        end(made.b);
      }}two three four five six seven.`;
    });
    const { film, b, kill } = made;
    same(problemsOf(film), []);
    const [starts, lands] = journeyOf(kill);
    const goAt = (share) => propAt(film, kill, 'go', starts + share * (lands - starts));
    ok(1 - goAt(0.8) > goAt(0.2), `${name}: it slows down before it`);
    const looks = (u) => ['as', 'state'].map((prop) => propAt(film, b, prop, lands + u) ?? null);
    same(looks(-0.02), ['green', null], name);
    ok(
      looks(0.1).some((look) => look === 'red' || look === 'no'),
      `${name}: nothing happens`,
    );
    same(propAt(film, kill, 'go', film.duration), 1, 'its row keeps it');
  }
});

test('sequence: a message that only tells something comes to rest as before', () => {
  let message;
  const film = build(() => {
    const [pod, dns] = [box('pod'), box('dns')];
    const calls = sequence([pod, dns]);
    show(calls);
    say`One ${() => {
      message = calls.message(pod, dns, 'web.blog');
      dns.set({ sub: 'web.blog' });
    }}two three four five six seven.`;
  });
  same(message.meets.how, 'tells');
  const [starts, lands] = journeyOf(message);
  near(propAt(film, message, 'go', (starts + lands) / 2), 0.5, 0.01);
});
