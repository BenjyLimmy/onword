// Compares pictures of the finished mp4 with the frames they should be.

import { run, sideBySide } from '../system/index.js';
import { flags } from './ffmpeg-flags.js';
import { WIDTH } from './shape.js';

const MOST_DECODERS = 10;
const LEAST_DB = 40;
const CLOSER_DB = 3; // a picture so much more like a neighbour is that neighbour

async function eachOf(jobs, most, work) {
  const queue = [...jobs];
  const next = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await work(job);
  };
  await Promise.all(Array.from({ length: Math.min(most, queue.length) }, next));
}

/** By the first frame of their chunk: ffmpeg finds that one without decoding what is before it. */
function byChunk(frames, starts) {
  const groups = new Map();
  for (const frame of frames) {
    const start = starts.findLast((first) => first <= frame);
    groups.set(start, [...(groups.get(start) ?? []), frame]);
  }
  return groups;
}

async function decode(file, start, frames, { fps, rows }) {
  const pictureBytes = WIDTH * rows * 1.5;
  const seek = Math.max(0, start / fps - 0.004);
  const picked = frames.map((frame) => `eq(n,${frame - start})`).join('+');
  const command = [
    ...flags(`-v error -nostdin -threads 2 -ss ${seek} -i`),
    file,
    ...flags(`-map 0:v -vf select='${picked}' -fps_mode passthrough -frames:v ${frames.length}`),
    ...flags('-f rawvideo -pix_fmt yuv420p -'),
  ];
  const wanted = frames.length * pictureBytes;
  let result = await run('ffmpeg', command, { raw: true });
  // on a busy computer it now and then ends early
  if (result.out.length !== wanted) result = await run('ffmpeg', command, { raw: true });
  const { out, code, err } = result;
  if (out.length !== wanted)
    throw new Error(
      `of the ${frames.length} pictures from ${(start / fps).toFixed(2)} s on ${out.length} bytes came out of the mp4, twice, and not ${wanted}; ffmpeg ended with ${code}${err && `: ${err.trim()}`}`,
    );
  return frames.map((_, i) => out.subarray(i * pictureBytes, (i + 1) * pictureBytes));
}

/** Decodes the frames at these moments; a worker compares each with the frame it should be. @returns {Promise<{ wrong: { t, text }[], count, worst }>} */
export async function provePictures(file, view, paint, { hashes, starts, rows, fps, times }) {
  const last = hashes.length - 1;
  const asked = times.map((t) => Math.max(0, Math.min(last, Math.round(t * fps))));
  const wanted = [...new Set(asked)].sort((a, b) => a - b);
  const wrong = [];
  let worst = 99;
  let turn = 0;

  const compare = (frame) => {
    const beside = [frame - 1, frame + 1].filter(
      (other) => other >= 0 && other <= last && hashes[other] !== hashes[frame],
    );
    const url = `${view.base}/extra/frame-${frame}`;
    turn++;
    return paint.call(turn % paint.count, 'compare', { url, frame, beside });
  };
  const prove = async (frame, picture) => {
    view.extra.set(`frame-${frame}`, async () => picture);
    const { own, others } = await compare(frame).catch((error) => {
      if (!/did not come out/.test(error.message)) throw error;
      // it was whole when it was decoded: the worker got only a part
      return compare(frame);
    });
    view.extra.delete(`frame-${frame}`);
    worst = Math.min(worst, own);
    const t = frame / fps;
    const name = `its picture at ${t.toFixed(2)} s`;
    const nearest = Math.max(...others);
    if (own < LEAST_DB) wrong.push({ t, text: `${name} is not the film's (${own.toFixed(0)} dB)` });
    else if (nearest > own + CLOSER_DB) {
      const values = `${own.toFixed(0)} dB, and ${nearest.toFixed(0)} dB for that one`;
      wrong.push({ t, text: `${name} is the one of a frame beside it (${values})` });
    }
  };
  await eachOf(byChunk(wanted, starts), sideBySide(MOST_DECODERS), async ([start, frames]) => {
    const pictures = await decode(file, start, frames, { fps, rows });
    await Promise.all(frames.map((frame, i) => prove(frame, pictures[i])));
  });
  return { wrong, count: wanted.length, worst };
}
