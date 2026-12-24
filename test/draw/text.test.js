// Letters that move slowly.
import { test } from 'node:test';
import { createPen, paint } from '../../src/draw/index.js';
import '../support/browser.js';
import { ok } from '../support/assert.js';

const LEVEL = 1 / 2048; // what slopes less is moved to whole pixels by the browser
const VISIBLE = 1 / 1500;

/** A canvas that draws nothing. It keeps its transform, and as `ofText` that of the last text. */
function blankCanvas() {
  let now = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const saved = [];
  const canvas = {
    canvas: { width: 1920, height: 1080 },
    globalAlpha: 1,
    ofText: null,
    fillText() {
      canvas.ofText = now;
    },
    save: () => saved.push(now),
    restore() {
      now = saved.pop();
    },
    getTransform: () => now,
    setTransform(a, b, c, d, e, f) {
      now = typeof a === 'object' ? a : { a, b, c, d, e, f };
    },
    transform(a, b, c, d, e, f) {
      now = {
        a: now.a * a + now.c * b,
        b: now.b * a + now.d * b,
        c: now.a * c + now.c * d,
        d: now.b * c + now.d * d,
        e: now.a * e + now.c * f + now.e,
        f: now.b * e + now.d * f + now.f,
      };
    },
  };
  const doNothing = () => {};
  return new Proxy(canvas, { get: (own, name) => (name in own ? own[name] : doNothing) });
}

test('text: a slow move does not stutter in a picture that is drawn smaller, because its line slopes enough on the screen', () => {
  const slopeAt = (scale) => {
    const canvas = blankCanvas();
    const pen = createPen();
    pen.text('10.0.0.7', 100, 100.4);
    paint(canvas, pen.list, { scale });
    return canvas.ofText.b;
  };

  for (const scale of [0.4, 0.9, 1, 1.5]) {
    const slope = slopeAt(scale);
    ok(slope > LEVEL && slope < VISIBLE, `at ${scale}: ${slope}`);
  }
});
