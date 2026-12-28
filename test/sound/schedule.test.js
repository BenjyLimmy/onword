// Which effects of a film are heard.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { schedule } from '../../src/sound/schedule.js';
import { ok, same } from '../support/assert.js';

const LEAST_GAP_S = 0.12;
const ROUNDING_S = 1e-9;

/** No two effects come closer to each other than they may. */
function expectApart(effects) {
  for (const [i, { t }] of effects.slice(1).entries()) {
    const gap = t - effects[i].t;
    ok(gap >= LEAST_GAP_S - ROUNDING_S, `only ${gap} s before the one at ${t} s`);
  }
}

/** So many effects of one kind, evenly spaced from 2 s on. */
const seriesOf = (kind, count, gap) =>
  Array.from({ length: count }, (_, i) => ({ t: 2 + i * gap, kind }));

test('schedule: of effects within 120 ms the most important one is kept', () => {
  const heard = schedule(
    [
      { t: 1, kind: 'tick' },
      { t: 1.05, kind: 'ok' },
      { t: 1.08, kind: 'arrive' },
      { t: 3, kind: 'leave' },
    ],
    10,
  );

  same(
    heard.map((effect) => effect.kind),
    ['ok', 'leave'],
  );
  expectApart(heard);
});

test('schedule: of a long run of one kind only a few are heard', () => {
  const wave = schedule(seriesOf('arrive', 100, 0.01), 10);
  const counter = schedule(seriesOf('count', 40, 0.05), 10);

  ok(wave.length >= 3 && wave.length <= 5, `${wave.length} of a wave of 100`);
  ok(counter.length >= 4 && counter.length <= 12, `${counter.length} of a count to 40`);
  expectApart(wave);
  expectApart(counter);
});

test('schedule: effects outside the film are dropped, in whatever order they are given', () => {
  const heard = schedule(
    [
      { t: -1, kind: 'tick' },
      { t: 10, kind: 'tick' },
      { t: 99, kind: 'tick' },
      { t: 5, kind: 'tick', gain: 0.5 },
    ],
    10,
  );

  same(
    heard.map((effect) => effect.t),
    [5],
  );
});

test('schedule: with more than ten effects in a part of the film its new pictures come without one', () => {
  const effects = (part, from, own) => [
    ...Array.from({ length: 4 }, (_, i) => ({
      t: from + i,
      kind: 'arrive',
      part,
      isPicture: true,
    })),
    ...Array.from({ length: own }, (_, i) => ({ t: from + 4 + i, kind: 'ok', part })),
  ];
  const kindsIn = (sounds) => schedule(sounds, 100).map(({ kind }) => kind);
  const count = (kinds, wanted) => kinds.filter((kind) => kind === wanted).length;

  same(count(kindsIn(effects(1, 0, 6)), 'arrive'), 4);
  same(count(kindsIn(effects(1, 0, 7)), 'arrive'), 0);
  same(count(kindsIn(effects(1, 0, 7)), 'ok'), 7);
  const two = kindsIn([...effects(1, 0, 6), ...effects(2, 20, 7)]);
  same([count(two, 'arrive'), count(two, 'ok')], [4, 13]);
});

test('schedule: an effect without a time or with a gain below 0 is refused', () => {
  assert.throws(() => schedule([{ t: NaN, kind: 'tick' }], 5), /t must be a number/);
  assert.throws(() => schedule([{ t: 1, kind: 'tick', gain: -1 }], 5), /gain/);
});
