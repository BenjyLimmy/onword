// The table of steps that check prints: how far, how long and how fast.
import { test } from 'node:test';
import { box, cells, link, row, say, show } from 'onword';
import { table } from '../../src/check/pace-table.js';
import { reportPace } from '../../src/cli/report.js';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

test('pace: the table has a row for every step', () => {
  const film = build(() => {
    const a = box('a');
    const b = box('b');
    const line = link(a, b);
    show(row(a, b), line);
    say`Now ${() => {
      line.send('one');
      b.as('good');
    }}it goes over there. And ${() => a.out()}that is all of it.`;
  });
  const pace = table(film);
  const printed = [];
  reportPace({ pace }, (line) => printed.push(line));

  same(
    pace.map((step) => step.start),
    ['"it"', '"that"'],
  );
  expectText(pace[0].moves, /^"one" \d+ px in \d\.\d s$/);

  const [, , firstStep] = printed;
  same(printed.length, 4, 'two lines of head and one for each step:');
  expectText(firstStep, /"one" \d+ px in/);
  expectText(firstStep, /"b" turns good/);
});

test('pace: a flow has a row where it begins, changes and ends, and nothing stands after it', () => {
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    const line = link(a, b);
    show(row(a, b), line);
    say`Now ${() => line.flow(2)}it goes over there. And ${() => line.flow(4)}more of it comes now.`;
    say`Then ${() => line.flow(0)}it is over and done.`;
  });
  const pace = table(film);
  const printed = [];
  reportPace({ pace }, (line) => printed.push(line));

  same(
    pace.map(({ start, leads, stands }) => [start, leads, stands]),
    [
      ['"it"', 'the flow from "a" to "b" begins', null],
      ['"more"', 'the flow from "a" to "b" goes on', null],
      ['"it"', 'the flow from "a" to "b" ends', null],
    ],
  );
  expectText(printed[2], /2 a second until \d+\.\d s .* begins$/);
});

test('pace: cells that get a colour and fill are counted once', () => {
  const film = build(() => {
    const pods = cells(12, { columns: 6 }).empty();
    show(pods);
    say`Now ${() => pods.fill(8, { as: 'good' })}eight of them are at work. And ${() => pods.fill(12, { as: 'good' })}then all of them are.`;
  });
  same(
    table(film).map(({ leads }) => leads.replace(' one by one', '')),
    ['8 cells turn good', '4 cells turn good'],
  );
});
