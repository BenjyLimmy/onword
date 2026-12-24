// The pixels of a canvas come in another order on another system; the converter gets them blue first.
import { test } from 'node:test';
import { same } from '../support/assert.js';
import '../support/own-cache.js';

const { openPage } = await import('../../src/page/index.js');

/** Two pixels of a picture that is kept in this order, as the converter gets them. Runs in the page. */
async function copied([base, format]) {
  const { copyPixels } = await import(`${base}/rig/src/render/pixels.js`);
  const [red, green, blue] = [10, 120, 250];
  const pixel = format.startsWith('RGB') ? [red, green, blue, 255] : [blue, green, red, 255];
  const picture = new VideoFrame(new Uint8Array([...pixel, ...pixel]), {
    format,
    codedWidth: 2,
    codedHeight: 1,
    timestamp: 0,
  });
  const area = new Uint8Array(8);
  await copyPixels(picture, area);
  picture.close();
  return [...area].filter((_, i) => i % 4 < 3);
}

test('frames: whatever order the browser keeps its pixels in, blue comes first', async () => {
  const view = await openPage();
  try {
    for (const format of ['BGRX', 'BGRA', 'RGBX', 'RGBA']) {
      const bytes = await view.page.evaluate(copied, [view.base, format]);
      same(bytes, [250, 120, 10, 250, 120, 10], `${format}:`);
    }
  } finally {
    await view.close();
  }
});
