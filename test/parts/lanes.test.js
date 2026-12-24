// lanes: bars that grow up to now, zoom, and parts at the head of a row.
import { test } from 'node:test';
import { box, col, lanes, link, say, show, value } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { bottom, momentsBetween, placeAt, right, textsAt, wordsAt } from '../support/probe.js';

const COLOURS = { good: 'green', bad: 'red', wanted: 'yellow' };

/** One container that runs 10 s and waits 20 s, and one that runs all 40 s. */
const twoContainers = (options) =>
  lanes(
    [
      [
        'web',
        [0, 10, 'runs', { as: 'good', ends: ['exit 1', 'bad'] }],
        [10, 30, '20 s', { as: 'wanted', ahead: true }],
      ],
      ['logs', [0, 40, 'runs', { as: 'good' }]],
    ],
    { to: 40, unit: 's', ...options },
  );

test('lanes: bars grow up to the present, a wait is there to its end as soon as it begins, the last word of a bar comes with its end', () => {
  let containers;
  const film = build(
    () => {
      containers = twoContainers({ now: 0 });
      show(containers);
      say`One ${() => containers.to(8)}two three four five six ${() => containers.to(20)}seven eight nine ten eleven twelve.`;
    },
    { colours: COLOURS },
  );

  const end = film.duration - 0.05;
  const widthOf = (row, bar, t) => placeAt(film, containers.at(row).at(bar), t).w;
  const fortySeconds = 2 * widthOf('logs', 1, end); // at the end it is second 20
  near(widthOf('web', 1, end), fortySeconds / 4, 2);
  near(widthOf('web', 2, end), fortySeconds / 2, 2);
  ok(widthOf('web', 1, 0.3) < 4 && widthOf('web', 2, 2.4) < 4, 'a bar is there before its time');

  const words = wordsAt(film, end);
  ok(!wordsAt(film, 2.4).includes('exit 1'), 'its last word is there before its end');
  ok(words.includes('exit 1') && words.includes('20 s'), words.join(' '));
  same(problemsOf(film), []);
});

test('lanes: without a present the bars are whole; a larger end zooms, the numbers stay apart, and a word without room stays away', () => {
  let containers;
  const film = build(
    () => {
      containers = twoContainers();
      show(containers);
      say`One two ${() => containers.set({ to: 600 })}three four five six seven eight nine ten.`;
    },
    { colours: COLOURS },
  );

  const end = film.duration - 0.05;
  const lane = placeAt(film, containers.at('logs'), 1);
  const barAt = (t) => placeAt(film, containers.at('logs').at(1), t);
  near(right(barAt(1)), right(lane), 12);
  near(barAt(end).w, barAt(1).w / 15, 3);

  const words = wordsAt(film, end);
  ok(wordsAt(film, 1).includes('30 s'), 'its scale has no 30 s');
  ok(words.includes('10 min') && !words.includes('20 s'), words.join(' '));

  const numbersAt = (t) =>
    textsAt(film, t)
      .filter((item) => /^\d+( s| min)?$/.test(item.text) && item.y0 > bottom(lane) + 20)
      .sort((one, other) => one.x0 - other.x0);
  for (const t of momentsBetween(0.3, end, 0.1)) {
    const numbers = numbersAt(t);
    for (const [i, number] of numbers.slice(1).entries()) {
      const before = numbers[i];
      ok(number.x0 >= before.x1 - 1, `${before.text} and ${number.text} at ${t.toFixed(1)}`);
    }
  }
  same(problemsOf(film), []);
});

test('lanes: .bar() adds a bar to a row, which comes at its word', () => {
  let containers;
  const film = build(
    () => {
      containers = twoContainers();
      show(containers);
      say`One two ${() => containers.bar('web', 30, 36, 'again', { as: 'good' })}three four five six.`;
    },
    { colours: COLOURS },
  );
  same(problemsOf(film), []);
  ok(!wordsAt(film, 0.6).includes('again'), 'it is there before its word');

  const end = film.duration - 0.05;
  const [before, added] = ['20 s', 'again'].map((words) =>
    placeAt(film, containers.at('web').at(words), end),
  );
  near(added.x, right(before), 4, 'it begins where the one before it ends:');
  near(added.w, before.w * 0.3, 4, '6 s beside 20 s:');
});

test('lanes: a part stands at the head of a row, can be linked and replaced; the present and the end may be values', () => {
  let runs;
  let oldHead;
  let newHead;
  const film = build(
    () => {
      const now = value(0);
      const to = value(40);
      const kubelet = box('kubelet');
      oldHead = box('web', { size: 's' });
      newHead = box('web', { size: 's', as: 'good' });
      runs = lanes([[oldHead, [0, 40, 'runs', { as: 'good' }]]], { now, to, unit: 's' });
      const starts = link(kubelet, oldHead);
      show(col(kubelet, runs), starts);
      say`One ${() => {
        now.to(20);
        starts.send('start');
      }}two three four five ${() => runs.at('web').put(newHead)}six seven eight nine ${() => to.to(80)}ten eleven twelve.`;
    },
    { colours: COLOURS },
  );

  const end = film.duration - 0.05;
  ok(
    placeAt(film, newHead, end).here > 0.9 && placeAt(film, oldHead, end).here <= 0.1,
    'the new one does not take its place',
  );
  near(placeAt(film, newHead, end).x, placeAt(film, oldHead, 1).x, 2);

  const whole = placeAt(film, runs, end);
  const bar = placeAt(film, runs.at('web').at(1), end);
  const eightySeconds = right(whole) - bar.x;
  near(bar.w, eightySeconds / 4, 6);
});

test('lanes: a very long time has as few numbers under it as a short one', () => {
  for (const unit of ['s', '']) {
    const film = build(() => {
      show(lanes([['job', [0, 900_000]]], { to: 1_000_000, unit }));
      say`One two three.`;
    });
    const count = textsAt(film, 1).length;
    ok(count > 5 && count < 15, `${count} texts with the unit "${unit}"`);
  }
});
