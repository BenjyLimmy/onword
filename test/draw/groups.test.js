// Groups and windows in the display list of a pen.
import { test } from 'node:test';
import { brush } from '../../src/draw/brush.js';
import { createPen } from '../../src/draw/index.js';
import '../support/browser.js';
import { same } from '../support/assert.js';

test('pen: a group in which a window shows nothing of what is behind it is left out', () => {
  const pen = createPen();
  const behind = () => pen.rect(0, 0, 40, 40, { fill: 'blue' });
  pen.group({ alpha: 0.5 }, () => pen.clip(200, 200, 60, 60, behind));
  same(pen._.list, []);
  pen.group({ alpha: 0.5 }, () => pen.clip(20, 20, 60, 60, behind));
  same(pen._.list.length, 1);
});

const points = [
  [0, 0],
  [300, 0],
];
/** Every call of the pen that takes a style. */
const CALLS = {
  rect: (pen, style) => pen.rect(0, 0, 40, 40, { fill: 'blue', ...style }),
  circle: (pen, style) => pen.circle(20, 20, 20, { fill: 'blue', ...style }),
  line: (pen, style) => pen.line(0, 0, 40, 0, style),
  poly: (pen, style) => pen.poly(points, { stroke: 'ink', ...style }),
  path: (pen, style) => pen.path('M0 0 L40 0', { stroke: 'ink', ...style }),
  arrow: (pen, style) => pen.arrow(points, style),
  icon: (pen, style) => pen.icon('server', 20, 20, 40, style),
  text: (pen, style) => pen.text('word', 0, 0, style),
};

test('pen: alpha in a style fades what one call draws, as one thing', () => {
  for (const [name, call] of Object.entries(CALLS)) {
    const full = createPen();
    call(full, {});
    const pale = createPen();
    call(pale, { alpha: 0.2 });
    same(pale._.list.length, 1, name);
    const [kind, , , , , , , alpha, , , , inner] = pale._.list[0];
    same([kind, alpha], ['g', 0.2], name);
    same(inner, full._.list, name);
    const gone = createPen();
    call(gone, { alpha: 0 });
    same(gone._.list, [], name);
  }
});

test('pen: text that is pale, or not seen at all, still gives its width', () => {
  const width = createPen().text('word', 0, 0);
  same(
    [0.2, 0].map((alpha) => createPen().text('word', 0, 0, { alpha })),
    [width, width],
  );
  // the pen of a part, which colours the words of the film
  const part = createPen();
  brush(part, new Map([['word', 'blue']])).text('a word', 0, 0, { alpha: 0.2 });
  same([part._.list.length, part._.list[0][0]], [1, 'g']);
});
