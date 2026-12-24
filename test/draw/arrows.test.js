// Arrowheads: none is drawn before there is room for it.
import { test } from 'node:test';
import { add, box, link, row, say, show } from 'onword';
import { createPen, inspect } from '../../src/draw/index.js';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { momentsBetween } from '../support/probe.js';

test('pen: an arrow that is shorter than its head is not drawn, whether it is that short or has only begun', () => {
  /** How many things are drawn for a level arrow: its line, and its head. */
  const drawnFor = (length, style) => {
    const points = [
      [0, 0],
      [length, 0],
    ];
    return createPen()
      .arrow(points, { width: 'bold', ...style })
      .finish().length;
  };

  same(drawnFor(12), 0);
  same(drawnFor(300, { upTo: 0.03 }), 0);
  same(drawnFor(300, { upTo: 0.5 }), 2);
  same(drawnFor(300), 2);
  same(drawnFor(12, { head: 'none' }), 1, 'a line without a head may be as short as it likes:');
});

test('pen: a stroke that is 0 wide is no stroke, whatever is drawn', () => {
  const style = { stroke: 'ink', width: 0 };
  const points = [
    [0, 0],
    [90, 0],
  ];
  const pen = createPen();
  pen.line(0, 0, 90, 0, style).rect(0, 0, 9, 9, style).circle(9, 9, 9, style);
  pen.poly(points, style).arrow(points, style);
  same(pen.finish(), []);
  const [face] = pen.rect(0, 0, 9, 9, { ...style, fill: 'blue' }).finish();
  same(face.slice(6, 8), ['blue', 0], 'its fill stays:');
});

test('link: the arrow of a line that comes has its head only when there is room for it', () => {
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    show(row(a, b));
    say`One ${() => add(link(a, b))}two three four.`;
  });
  const isHead = ({ kind, fill, x0, y0, x1, y1 }) =>
    kind === 'path' && fill && y1 - y0 < 40 && x1 - x0 > 1 && x1 - x0 < 40;

  const heights = momentsBetween(0, 2, 1 / 120)
    .flatMap((t) => inspect(film.frame(t)).filter(isHead))
    .map((head) => head.y1 - head.y0);
  ok(heights.length > 10, 'there is no head, so this shows nothing');
  ok(Math.min(...heights) > 10, `the smallest head is ${Math.min(...heights)} px high`);
});
