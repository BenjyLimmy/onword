// What a line does to the bars of a row: which one is lost, what comes later, and where the row ends.
import { test } from 'node:test';
import { afterLines } from '../../src/parts/timeline/hits.js';
import { same } from '../support/assert.js';

const spans = ({ bars }) => bars.map(({ from, to }) => [from, to]);
const lost = ({ bars }) =>
  bars.map((one) => one.lost.map(({ from, to, share }) => [from, to, share]));
const three = [
  { from: 0, to: 10 },
  { from: 10, to: 20 },
  { from: 20, to: 30 },
];
const line = (at, how) => ({ at, cut: at, share: 1, ...how });

test('hits: what is under way begins again, and only what follows is later', () => {
  const after = afterLines(three, [line(14, { again: true })]);
  same(spans(after), [
    [0, 10],
    [14, 24],
    [24, 34],
  ]);
  same(lost(after), [[], [[10, 14, 1]], []]);
  same(after.until, Infinity);
});

test('hits: between two bars, and at the end of one, nothing is lost', () => {
  for (const at of [10, 20, 30]) {
    const after = afterLines(three, [line(at, { again: true })]);
    same(lost(after), [[], [], []], `a line at ${at}`);
    same(spans(after), spans({ bars: three }), `a line at ${at}`);
  }
});

test('hits: what is done in the time that was left goes on, and what is not is lost up to there', () => {
  same(lost(afterLines(three, [line(14, { cut: 20, again: true })])), [[], [], []]);
  const late = afterLines([{ from: 0, to: 80 }], [line(24, { cut: 54, again: true })]);
  same(lost(late), [[[0, 54, 1]]]);
  same(spans(late), [[54, 134]]);
});

test('hits: without a second try the row ends at the line', () => {
  const after = afterLines(three, [line(14)]);
  same(after.until, 14);
  same(
    after.bars.map(({ over }) => over),
    [0, 1, 1],
  );
  same(
    afterLines(three, [line(14), line(25, { again: true })]).until,
    14,
    'one that is over is not hit again',
  );
});

test('hits: two lines hit one bar twice, and half of the way is half of it', () => {
  const twice = afterLines(
    [{ from: 0, to: 10 }],
    [line(12, { again: true }), line(4, { again: true })],
  );
  same(lost(twice), [
    [
      [0, 4, 1],
      [4, 12, 1],
    ],
  ]);
  same(spans(twice), [[12, 22]]);
  same(spans(afterLines(three, [line(14, { again: true, share: 0.5 })])), [
    [0, 10],
    [14, 22],
    [22, 32],
  ]);
});
