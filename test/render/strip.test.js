// The strip below the picture: what it draws while a caption stands there.
import { test } from 'node:test';
import { inspect } from '../../src/draw/index.js';
import { PICTURE_ROWS, rowsOf, STRIP_ROWS, WIDTH } from '../../src/render/shape.js';
import { captionStrip } from '../../src/render/strip.js';
import { near, ok, same } from '../support/assert.js';
import { exampleNames, loadExample } from '../support/examples.js';

const PHONE_PX = 390;

/** What the strip of an example shows for each of its captions. */
async function shownIn(name) {
  const strip = captionStrip((await loadExample(name)).build());
  return strip.captions.map((caption) => {
    const things = inspect(strip.at(caption.from));
    const texts = things.filter(({ kind }) => kind === 'text');
    return { ...caption, texts, others: things.filter(({ kind }) => kind !== 'text') };
  });
}

test('strip: the frame is 4 to 3 with it, and as before without', () => {
  same([rowsOf(false), rowsOf(true)], [PICTURE_ROWS, PICTURE_ROWS + STRIP_ROWS]);
  same(WIDTH / rowsOf(true), 4 / 3);
});

test('strip: in every example the words can be read on a phone, and lie inside', async () => {
  for (const name of exampleNames())
    for (const { lines, texts, others } of await shownIn(name)) {
      same(
        texts.map(({ text }) => text),
        lines,
      );
      for (const { size, x0, x1, y0, y1 } of [
        ...texts,
        ...others.map((o) => ({ size: 72, ...o })),
      ]) {
        ok((size * PHONE_PX) / WIDTH >= 14, `${size} px in ${name}`);
        ok(x0 >= 0 && x1 <= WIDTH && y0 >= 0 && y1 <= STRIP_ROWS, `${name}: ${lines.join(' / ')}`);
      }
    }
});

test('strip: no caption jumps in height, whether it has one line or two', async () => {
  const all = await shownIn('https');
  ok(new Set(all.map(({ lines }) => lines.length)).size === 2, 'one line and two are in the film');
  for (const { texts } of all) {
    near(texts[0].y0, all[0].texts[0].y0, 0.01);
    near((texts[0].x0 + texts[0].x1) / 2, WIDTH / 2, 0.01);
  }
});

test('strip: the second voice stands on a ground, the first one does not', async () => {
  const all = await shownIn('https');
  ok(new Set(all.map(({ who }) => who)).size === 2, 'both voices are in the film');
  for (const { who, texts, others } of all) {
    same(others.length, who === 'learner' ? 1 : 0, `${who}: ${texts[0].text}`);
    for (const ground of others)
      ok(texts.every((text) => ground.x0 < text.x0 && ground.x1 > text.x1 && ground.y0 < text.y0));
  }
});

test('strip: it is empty when nobody has spoken yet, and one list as long as a caption stands', async () => {
  const strip = captionStrip((await loadExample('pod')).build());
  same(strip.at(0), []);
  const { from, to } = strip.captions[1];
  ok(strip.at(from) === strip.at(to - 0.01));
  ok(strip.at(to) !== strip.at(from));
});
