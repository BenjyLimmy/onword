// Frames that come out of an mp4, side by side in one picture, each with its second and its sentence.
import { loadFonts } from '../draw/index.js';
import { canvas, laid, png } from './tiles.js';

/** What stands under a frame: the longest sentence that is spoken has 22 words. */
const FOOT = { size: 20, down: 24 };
const NOTE_PX = 38; // from the frame to the middle of the first line of its sentence
/** So many letters a line holds for each pixel of its width. */
const LETTERS_A_PX = 0.1;
/** What a place is framed with that is to be looked at. */
const ROUND = { gap: 5, line: 2, colour: '#d6453d' };

/** A thin line round a place, with some room between. */
function frameRound(ctx, [left, top, right, bottom], { width, height }) {
  const [x, y] = [left * width - ROUND.gap, top * height - ROUND.gap];
  ctx.strokeStyle = ROUND.colour;
  ctx.lineWidth = ROUND.line;
  ctx.strokeRect(x, y, right * width + ROUND.gap - x, bottom * height + ROUND.gap - y);
}

async function pictureOf({ url, width, height, box }) {
  const bytes = await (await fetch(url)).arrayBuffer();
  const picture = canvas(width, height);
  const data = new ImageData(new Uint8ClampedArray(bytes), width, height);
  const ctx = picture.getContext('2d', { alpha: false });
  ctx.putImageData(data, 0, 0);
  if (box) frameRound(ctx, box, { width, height });
  return picture;
}

function footFor(notes, width) {
  const longest = Math.max(...notes.map(({ text }) => text.length));
  const lines = Math.max(1, Math.ceil(longest / (width * LETTERS_A_PX)));
  return { ...FOOT, lines, px: NOTE_PX + lines * FOOT.down };
}

/**
 * @param {{ url: string, width: number, height: number, note?: string, text?: string, box?: number[] }[]} frames
 *   url: where the bytes of the picture are, 4 a pixel; box: a place that is framed, left, top, right, bottom, from 0 to 1
 * @param {number} [columns] without it the first frame alone, with nothing under it
 */
export async function framesOfMade(frames, columns) {
  const pictures = await Promise.all(frames.map(pictureOf));
  if (!columns) return png(pictures[0]);
  await loadFonts();
  const [{ width, height }] = frames;
  const foot = footFor(frames, width);
  return laid(frames, { columns, width, height, foot }, (i) => pictures[i]);
}
