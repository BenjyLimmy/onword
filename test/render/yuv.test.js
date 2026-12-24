// yuv.wasm turns the picture of a canvas into the colours of a video. Here the same is written out plainly:
// BT.709 in limited range, and one colour for 2 x 2 pixels, taken at the left ones, with their neighbours.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';

const WIDTH = 1920;
const HEIGHT = 1080;
const CODED_HEIGHT = 1088; // a video has whole blocks of 16 rows
const LUMA_BYTES = WIDTH * CODED_HEIGHT;
const CHROMA_BYTES = LUMA_BYTES / 4;

const wasm = readFileSync(new URL('../../src/render/yuv.wasm', import.meta.url));

/** Share of red, green and blue in the luma, and the largest value of a difference to it. */
const RED = 0.2126;
const GREEN = 0.7152;
const BLUE = 0.0722;
const lumaOf = ([b, g, r]) => RED * r + GREEN * g + BLUE * b;
const video = {
  y: (pixel) => 16 + (219 / 255) * lumaOf(pixel),
  u: (pixel) => 128 + (224 / 255) * ((pixel[0] - lumaOf(pixel)) / (2 * (1 - BLUE))),
  v: (pixel) => 128 + (224 / 255) * ((pixel[2] - lumaOf(pixel)) / (2 * (1 - RED))),
};

/** Lets the program convert a picture that is given as a function from a place to [blue, green, red]. */
async function convert(colourAt) {
  const { instance } = await WebAssembly.instantiate(wasm);
  const { memory, conv, __heap_base: heap } = instance.exports;
  const from = Math.ceil(heap.value / 64) * 64;
  const to = from + WIDTH * HEIGHT * 4;
  const canvas = new Uint8Array(memory.buffer, from, WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) canvas.set(colourAt(x, y), 4 * (y * WIDTH + x));
  conv(from, to);
  const bytes = new Uint8Array(memory.buffer, to, LUMA_BYTES + 2 * CHROMA_BYTES);
  const chroma = (plane, x, y) => bytes[LUMA_BYTES + plane * CHROMA_BYTES + (y * WIDTH) / 2 + x];
  return {
    y: (x, y) => bytes[y * WIDTH + x],
    u: (x, y) => chroma(0, x, y),
    v: (x, y) => chroma(1, x, y),
  };
}

/** The mean colour behind the chroma at (x, y): two rows, and the columns 2x - 1, 2x, 2x + 1 with weights 1 2 1. */
function meanAt(colourAt, x, y) {
  const sum = [0, 0, 0];
  for (const row of [2 * y, 2 * y + 1])
    for (const [column, weight] of [
      [Math.max(0, 2 * x - 1), 1],
      [2 * x, 2],
      [2 * x + 1, 1],
    ])
      colourAt(column, row).forEach((value, i) => {
        sum[i] += (weight * value) / 8;
      });
  return sum;
}

/** Compares both at places all over the picture, also at its edges. */
async function expectSameAsPlain(colourAt) {
  const converted = await convert(colourAt);
  const expectClose = (kind, x, y, expected) =>
    ok(
      Math.abs(converted[kind](x, y) - expected) <= 1,
      `${kind} at ${x}, ${y}: ${converted[kind](x, y)}, and plainly ${expected.toFixed(2)}`,
    );
  const columns = [0, 1, 2, 7, 8, 9, 15, 16, 17, 400, 959];
  const rows = [0, 1, 2, 270, 539];
  for (const y of rows)
    for (const x of columns) {
      expectClose('y', x, y, video.y(colourAt(x, y)));
      expectClose('u', x, y, video.u(meanAt(colourAt, x, y)));
      expectClose('v', x, y, video.v(meanAt(colourAt, x, y)));
    }
}

test('colours: black, white and the full hues become the values of BT.709', async () => {
  const cases = [
    { bgr: [0, 0, 0], yuv: [16, 128, 128] },
    { bgr: [255, 255, 255], yuv: [235, 128, 128] },
    { bgr: [0, 0, 255], yuv: [63, 102, 240] },
    { bgr: [0, 255, 0], yuv: [173, 42, 26] },
    { bgr: [255, 0, 0], yuv: [32, 240, 118] },
  ];
  for (const { bgr, yuv } of cases) {
    const { y, u, v } = await convert(() => bgr);
    same([y(5, 5), u(5, 5), v(5, 5)], yuv, `${bgr}:`);
    same([y(1919, 1079), u(959, 539), v(959, 539)], yuv, `${bgr} in the last corner:`);
  }
});

test('colours: a picture in which each pixel differs comes out as the plain conversion has it', () =>
  expectSameAsPlain((x, y) => [(x * 37 + y * 11) % 256, (x * 5 + y * 91) % 256, (x ^ y) % 256]));

test('colours: next to flat areas, which are done faster, the edges are right too', () =>
  expectSameAsPlain((x, y) => (x < 8 || (x > 398 && y < 300) ? [200, 40, 10] : [20, 220, 130])));
