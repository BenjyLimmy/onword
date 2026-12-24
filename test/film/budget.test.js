// How long a film takes to build and a frame to work out, in processor time. Run by itself: `node test/run.js budget`.
import { test } from 'node:test';
import { box, cells, col, film, link, number, row, say, show, text } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { loadExample } from '../support/examples.js';
import { momentsBetween } from '../support/probe.js';
import { leastMs } from '../support/processor-time.js';

/** What a frame takes on average, asked at every tenth of a second. */
function frameMs(made, runs = 1) {
  const moments = momentsBetween(0, made.duration, 0.1);
  const all = leastMs(runs, () => {
    for (const t of moments) made.frame(t);
  });
  return all / moments.length;
}

/** 29 sentences in which nearly every kind of change happens. */
const longFilm = () =>
  film('long', { colours: { good: 'green' } }, () => {
    const a = box('a', { icon: 'server' });
    const b = box('b');
    const count = number(0, { unit: 'rows' });
    const heap = cells(60);
    const line = link(a, b);
    show(row(a, b));
    for (let i = 0; i < 29; i++) {
      const isOdd = i % 2 === 1;
      const words = text(`words ${i}`);
      const picture = () => show(isOdd ? row(col(a, count), heap, words) : row(a, b, words));
      const change = () => (isOdd ? heap.fill(20 + i, { as: 'good' }) : line.send('hello'));
      const point = () => {
        count.to(i * 100);
        a.mark();
      };
      say`This is sentence number ${i}, and ${picture}it goes on for a while ${change}so that there is a lot ${point}to do ${() => a.as(i % 4 ? 'good' : null)}in it.`;
      if (isOdd) heap.empty();
    }
  });

test('budget: a film of 2.5 minutes builds in under a second, a frame takes under 1 ms', (t) => {
  let made;
  const buildMs = leastMs(6, () => {
    made = longFilm().build();
  });
  const eachMs = frameMs(made);
  t.diagnostic(`built in ${buildMs.toFixed(0)} ms, a frame in ${eachMs.toFixed(2)} ms`);
  ok(made.duration > 120, `only ${made.duration} s`);
  ok(buildMs < 1000, `built in ${buildMs.toFixed(0)} ms`);
  ok(eachMs < 1, `a frame takes ${eachMs.toFixed(2)} ms`);
});

for (const name of ['axes', 'curves', 'plane', 'formula'])
  test(`budget: ${name} builds in under 700 ms, a frame takes under 1 ms`, async (t) => {
    const example = await loadExample(`parts/${name}`);
    let made = example.build(); // the first one also loads the metrics of the letters
    const buildMs = leastMs(5, () => {
      made = example.build();
    });
    const eachMs = frameMs(made, 5);
    t.diagnostic(`built in ${buildMs.toFixed(0)} ms, a frame in ${eachMs.toFixed(2)} ms`);
    ok(buildMs < 700, `built in ${buildMs.toFixed(0)} ms`);
    ok(eachMs < 1, `a frame takes ${eachMs.toFixed(2)} ms`);
  });

test('budget: three hundred cells build in under 120 ms, a frame of them takes under 6 ms', () => {
  const body = () => {
    const heap = cells(300);
    show(heap);
    say`Now ${() => heap.fill(300, { as: 'good', order: 'scatter' })}all of them and there is some time to look at it.`;
  };
  let made = build(body);
  const buildMs = leastMs(3, () => {
    made = build(body);
  });
  const eachMs = frameMs(made, 3);
  same(problemsOf(made), []);
  const cellsDrawn = new Set(
    inspect(made.frame(made.duration - 0.05)).map(({ x0, y0 }) => `${x0} ${y0}`),
  );
  ok(cellsDrawn.size >= 300, `only ${cellsDrawn.size} cells are drawn`);
  ok(buildMs < 120, `built in ${buildMs.toFixed(0)} ms`);
  ok(eachMs < 6, `a frame takes ${eachMs.toFixed(1)} ms`);
});
