// A circle with fade is light: strongest in the middle, nothing at the rim, and the eye sees no ring in between.
import { test } from 'node:test';
import { near, ok } from '../support/assert.js';
import '../support/own-cache.js';

const { openPage } = await import('../../src/page/index.js');

const [SIDE_PX, RADIUS_PX] = [400, 180];

/** How far each px on the way from the middle of a light to the right edge is from the bare ground, 0 to 255. Runs in the page. */
async function brightness([base, theme, side, radius]) {
  const { createPen, paint } = await import(`${base}/rig/src/draw/index.js`);
  const row = (draw) => {
    const context = new OffscreenCanvas(side, side).getContext('2d');
    const pen = createPen().start();
    draw(pen);
    paint(context, pen.finish(), { theme });
    // several rows: one alone has the grain with which the browser hides the steps of a colour
    const { data } = context.getImageData(side / 2, side / 2 - 4, side / 2, 8);
    return Array.from({ length: side / 2 }, (_, x) => {
      const blues = Array.from({ length: 8 }, (_, y) => data[(y * (side / 2) + x) * 4 + 2]);
      return blues.reduce((sum, blue) => sum + blue, 0) / 8;
    });
  };
  const ground = row(() => {});
  const lit = row((pen) => pen.circle(side / 2, side / 2, radius, { fill: 'red', fade: true }));
  return lit.map((blue, x) => Math.abs(blue - ground[x]));
}

test('light: it falls softly from the middle to nothing, in the light and in the dark theme', async () => {
  const view = await openPage();
  try {
    for (const theme of ['paper', 'night']) {
      const far = await view.page.evaluate(brightness, [view.base, theme, SIDE_PX, RADIUS_PX]);
      const [middle] = far;
      ok(middle > 25, `${theme}: nothing is seen in the middle: ${middle}`);
      near(far[RADIUS_PX / 2], middle / 2, middle * 0.05, `${theme}, half way:`);
      const steps = far.slice(1).map((value, x) => far[x] - value);
      ok(Math.min(...steps) > -1.1, `${theme}: it gets brighter on the way: ${Math.min(...steps)}`);
      ok(Math.max(...steps) < 0.03 * middle + 1.1, `${theme}: an edge of ${Math.max(...steps)}`);
      near(Math.max(...far.slice(RADIUS_PX - 2)), 0, 1, `${theme}, at the rim:`);
    }
  } finally {
    await view.close();
  }
});
