// Words that are cut by the edge of the bar they stand in.
import { test } from 'node:test';
import { custom, say, show } from 'onword';
import { cutByWindow } from '../../src/check/cut-by-window.js';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

/** A bar as wide as `w` says, with a word in it that is cut at its end; in the second sentence it becomes `to` wide. */
const barOf = (w, to) =>
  build(() => {
    const bar = custom({
      w: 1200,
      h: 300,
      name: 'the bar',
      state: { long: w },
      draw(pen, s) {
        pen.clip(100, 100, s.long, 100, () => {
          pen.rect(100, 100, s.long, 100, { fill: 'blue' });
          pen.text('converts', 120, 150, { size: 60, align: 'left' });
        });
      },
    });
    show(bar);
    say`One two three four five.`;
    say`Now ${() => bar.to({ long: to }, { d: 3 })}one two three four five six seven eight.`;
    say`And one two three four five.`;
  });

test('cut by its window: a word of which a few letters stand there is told', () => {
  const [{ line, text }, ...more] = cutByWindow(barOf(600, 120));
  same([line > 0, more], [true, []]);
  expectText(
    text,
    /^cut by the edge of what they stand in, while nothing moves: "converts" at \d+\.\d s\. /,
  );
});

test('cut by its window: a word that has room, or that is cut only while the bar grows, is not', () => {
  same(cutByWindow(barOf(600, 700)), []);
  same(cutByWindow(barOf(1, 600)), []);
});
