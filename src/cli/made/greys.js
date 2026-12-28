// Small grey pictures of a film that is made, ten a second: enough to see where it stands still and where it differs from another.
import { start } from '../../system/index.js';

const WIDTH = 240;
const HEIGHT = 135;
const SIZE = WIDTH * HEIGHT;
export const STEP_S = 0.1;
/** Of 255. What an encoder makes of the same picture differs by less; one letter in another place by more. */
const SEEN = 8;
/** Of the last word of a sentence its subtitle still stands so long. */
const LINGER_S = 0.25;
/** What a sentence does at its end has begun so long after its last word, and is over after OWN_S. */
const BEGINS_S = 0.15;
const OWN_S = 1.5;
const CALM_STEPS = 2;

/** One picture after the other of an ffmpeg that writes them raw. */
async function* pieces(child, size) {
  let parts = [];
  let length = 0;
  for await (const chunk of child.stdout) {
    parts.push(chunk);
    length += chunk.length;
    if (length < size) continue;
    let whole = Buffer.concat(parts);
    for (; whole.length >= size; whole = whole.subarray(size)) yield whole.subarray(0, size);
    parts = [whole];
    length = whole.length;
  }
}

/**
 * The pictures of one film, or of two under each other as long as both last, from the beginning on.
 * @param {string[]} files
 * @param {number} until the second at which it ends
 * @returns {AsyncGenerator<Buffer[]>} each time a picture of each film
 */
export async function* greys(files, until) {
  // rounded up, a frame of the output is what is on the screen at its second
  const small = `fps=${1 / STEP_S}:round=up,scale=${WIDTH}:${HEIGHT}:flags=area,format=gray`;
  const each = files.map((_, i) => `[${i}:v:0]${small}[g${i}]`).join(';');
  const names = files.map((_, i) => `[g${i}]`).join('');
  const joined =
    files.length > 1 ? `${names}vstack=inputs=${files.length}:shortest=1` : `${names}null`;
  const child = start('ffmpeg', [
    ...['-v', 'error', '-nostdin'],
    ...files.flatMap((file) => ['-i', file]),
    ...['-filter_complex', `${each};${joined}`],
    ...['-frames:v', String(Math.floor(until / STEP_S + 1e-6) + 1), '-f', 'rawvideo', '-'],
  ]);
  const errors = [];
  child.stderr.on('data', (chunk) => errors.push(chunk));
  const ended = new Promise((done, fail) => {
    child.once('close', done);
    child.once('error', fail);
  });
  ended.catch(() => {});
  for await (const both of pieces(child, SIZE * files.length)) {
    yield files.map((_, i) => both.subarray(i * SIZE, (i + 1) * SIZE));
  }
  if (await ended) throw new Error(`ffmpeg failed: ${Buffer.concat(errors).toString().trim()}`);
}

/**
 * Where two pictures differ.
 * @returns {{ count: number, box: number[] } | null} count: of the points that do; box: around them, left, top, right, bottom, each from 0 to 1
 */
export function difference(a, b) {
  if (a.equals(b)) return null;
  let count = 0;
  let [left, top, right, bottom] = [WIDTH, HEIGHT, 0, 0];
  for (let i = 0; i < SIZE; i++) {
    if (Math.abs(a[i] - b[i]) < SEEN) continue;
    count += 1;
    const x = i % WIDTH;
    const y = (i - x) / WIDTH;
    left = Math.min(left, x);
    right = Math.max(right, x + 1);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y + 1);
  }
  if (!count) return null;
  return { count, box: [left / WIDTH, top / HEIGHT, right / WIDTH, bottom / HEIGHT] };
}

/**
 * The last picture of each sentence: the first one behind its last word that has stood still for a moment, or else
 * the last one before the next sentence. While something moves on and on, as the sign for time to think does, the
 * one at its last word.
 * @param {import('./made-film.js').Made} made
 * @returns {Promise<{ t: number, grey: Buffer }[]>} for each sentence in its order
 */
export async function lastPictures({ file, said, duration }) {
  const found = [];
  let step = 0;
  let still = 0; // steps since something moved
  let last = null;
  let atEnd = null; // the picture at the last word of the sentence that is looked for
  /** The picture of the sentence that is looked for, once it is known. */
  const lastOf = ({ to }, next, now) => {
    const end = to - LINGER_S;
    if (now.t < end) return null;
    atEnd ??= now;
    if (still >= CALM_STEPS && now.t >= end + BEGINS_S) return now;
    if (now.t + STEP_S >= (next?.from ?? duration)) return now;
    return now.t >= end + OWN_S ? atEnd : null;
  };
  for await (const [picture] of greys([file], duration)) {
    const now = { t: step * STEP_S, grey: Buffer.from(picture) };
    still = last && !difference(now.grey, last.grey) ? still + 1 : 0;
    while (found.length < said.length) {
      const picked = lastOf(said[found.length], said[found.length + 1], now);
      if (!picked) break;
      found.push(picked);
      atEnd = null;
    }
    last = now;
    step += 1;
  }
  return [...found, ...said.slice(found.length).map(() => last)];
}
