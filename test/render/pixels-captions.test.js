// A film with captions keeps its picture, pixel for pixel, and the proof sees what stands below it.
import { copyFileSync } from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { SMALL_FILM } from '../support/command.js';
import { cache } from '../support/own-cache.js';

const { openPage } = await import('../../src/page/index.js');
const { painters, rowsOf, WIDTH } = await import('../../src/render/index.js');
const { slotFiles } = await import('../../src/render/painters.js');
const { run } = await import('../../src/system/index.js');

const FPS = 60;
const THE_SAME = 99;
const [PLAIN, WITH_CAPTIONS] = [0, 1]; // which worker has which film
const MARK = 'test-slot'.padEnd(32, '.');

let view;
let paint;
let slot;
let captions;

before(async () => {
  view = await openPage();
  paint = await painters(view, 2);
  const film = { url: view.url(SMALL_FILM), theme: 'paper', fps: FPS };
  await paint.call(PLAIN, 'open', film);
  await paint.call(WITH_CAPTIONS, 'open', { ...film, captions: true });
  await paint.call(WITH_CAPTIONS, 'slot', { id: 0, mark: MARK });
  [slot] = slotFiles(view.profile, [MARK]);
  captions = await paint.call(WITH_CAPTIONS, 'captions');
});
after(() => view?.close());

/** A frame of the film with captions as the encoder gets it, without loss: these rows of it. */
async function drawn(frame, rows) {
  const file = path.join(cache, 'frame.h264');
  const bytes = await paint.call(WITH_CAPTIONS, 'pack', { slot: 0, from: frame, same: [false] });
  copyFileSync(slot, file);
  const input = ['-v', 'error', '-f', 'h264', '-i', `subfile,,start,0,end,${bytes},,:${file}`];
  const cut = ['-vf', `crop=${WIDTH}:${rows}:0:0`, '-frames:v', '1'];
  const { out } = await run(
    'ffmpeg',
    [...input, ...cut, '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-'],
    { raw: true },
  );
  return out;
}

/** How like these pixels are to a frame as this worker draws it, in dB. */
async function likeness(worker, frame, pixels) {
  view.extra.set('frame', async () => pixels);
  const url = `${view.base}/extra/frame`;
  const { own } = await paint.call(worker, 'compare', { url, frame, beside: [] });
  return own;
}

test('captions: the picture above them is the one of the film without them, in every pixel', async () => {
  ok(captions.length > 4, `only ${captions.length} captions`);
  for (const { from, to, lines } of captions) {
    const frame = Math.round(((from + to) / 2) * FPS);
    const picture = await drawn(frame, rowsOf(false));
    same(await likeness(PLAIN, frame, picture), THE_SAME, `${lines.join(' / ')}:`);
  }
});

test('captions: the proof tells a frame with the wrong one from the right one', async () => {
  const [{ to }] = captions;
  const next = Math.ceil(to * FPS);
  const whole = await drawn(next, rowsOf(true));
  same(await likeness(WITH_CAPTIONS, next, whole), THE_SAME);
  const one = await likeness(WITH_CAPTIONS, next - 1, whole);
  ok(one < 40, `with the caption before it, it is as like as ${one} dB`);
});
