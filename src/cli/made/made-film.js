// An mp4 as it is found: how long it is, its sentences, and its frames by their seconds. Its film file is not asked for.
import { run, Stop } from '../../system/index.js';

const QUIET = ['-v', 'error', '-nostdin'];
/** A film that `make` wrote has a frame each 1/60 s; so much a second may miss a frame by rounding and still mean it. */
const NEAR_FRAMES = 0.01;
const SEEK_BEFORE_S = 0.004; // the first frame that is not before this is the one that is meant

const secondsOf = (stamp) =>
  stamp
    .replace(',', '.')
    .split(':')
    .reduce((sum, part) => sum * 60 + Number(part), 0);

/** The sentences of an srt, counted from 1. */
const readSrt = (text) =>
  text
    .split(/\r?\n\r?\n+/)
    .map((block) => block.trim().split(/\r?\n/))
    .filter(([, times]) => times?.includes('-->'))
    .map(([, times, ...lines], i) => {
      const [from, to] = times.split(' --> ').map(secondsOf);
      return { n: i + 1, from, to, text: lines.join(' ').trim() };
    });

async function probe(file) {
  const wanted = 'stream=codec_type,width,height,avg_frame_rate,nb_frames,duration:format=duration';
  const { out, err, code } = await run('ffprobe', [
    ...['-v', 'error', '-show_entries', wanted, '-of', 'json'],
    file,
  ]);
  if (code) throw new Stop(`${file} cannot be read as a film: ${err.trim().split('\n').at(-1)}`);
  return JSON.parse(out);
}

/**
 * @typedef {object} Made an mp4
 * @property {string} file
 * @property {number} fps
 * @property {number} count of its frames
 * @property {number} duration in seconds
 * @property {number} width
 * @property {number} height
 * @property {boolean} isHeard whether it has sound
 * @property {{ n: number, from: number, to: number, text: string }[]} said its subtitles, one for each sentence
 */

/** @returns {Promise<Made>} */
export async function readMade(file) {
  const { streams = [], format } = await probe(file);
  const ofKind = (kind) => streams.find((stream) => stream.codec_type === kind);
  const video = ofKind('video');
  if (!video) throw new Stop(`${file} has no picture`);
  const [frames, seconds] = video.avg_frame_rate.split('/').map(Number);
  const fps = frames / seconds;
  const duration = Number(video.duration ?? format.duration);
  const { out: srt } = ofKind('subtitle')
    ? await run('ffmpeg', [...QUIET, '-i', file, '-map', '0:s:0', '-f', 'srt', '-'])
    : { out: '' };
  return {
    ...{ file, fps, duration, width: video.width, height: video.height },
    count: Number(video.nb_frames) || Math.round(duration * fps),
    isHeard: Boolean(ofKind('audio')),
    said: readSrt(srt),
  };
}

/** The number of the frame that is on the screen at this second. */
export const frameAt = ({ fps, count }, t) =>
  Math.max(0, Math.min(count - 1, Math.floor(t * fps + NEAR_FRAMES)));

/** What is said at this second, if anything. */
export const saidAt = ({ said }, t) => said.find(({ from, to }) => from <= t && t <= to);

/** Frames so close to each other come out of one run of ffmpeg: from one to the next it decodes all that is between them. */
const TOGETHER_S = 10;

/** The numbers of frames, in groups that are close together. */
function groupsOf(frames, fps) {
  const groups = [];
  for (const frame of [...new Set(frames)].sort((a, b) => a - b)) {
    const last = groups.at(-1);
    if (last && frame - last.at(-1) <= TOGETHER_S * fps) last.push(frame);
    else groups.push([frame]);
  }
  return groups;
}

/** These frames of the film, from the first on, by their number. */
async function decode(made, frames, { width, height }) {
  const [first] = frames;
  const picked = frames.map((frame) => `eq(n,${frame - first})`).join('+');
  const { out, err } = await run(
    'ffmpeg',
    [
      ...[...QUIET, '-ss', String(Math.max(0, first / made.fps - SEEK_BEFORE_S)), '-i', made.file],
      ...['-map', '0:v:0', '-vf', `select='${picked}',scale=${width}:${height}:flags=lanczos`],
      ...['-fps_mode', 'passthrough', '-frames:v', String(frames.length)],
      ...['-f', 'rawvideo', '-pix_fmt', 'rgba', '-'],
    ],
    { raw: true },
  );
  const bytes = width * height * 4;
  if (out.length !== frames.length * bytes) {
    throw new Error(
      `of ${frames.length} frames from ${(first / made.fps).toFixed(2)} s on ${out.length / bytes} came out of ${made.file}${err && `: ${err.trim()}`}`,
    );
  }
  return frames.map((frame, i) => [frame, out.subarray(i * bytes, (i + 1) * bytes)]);
}

/**
 * The frames that are on the screen at these seconds, `width` pixels wide.
 * @param {Made} made
 * @param {number[]} times
 * @returns {Promise<{ width: number, height: number, pictures: Buffer[] }>} a picture for each second, 4 bytes a pixel
 */
export async function picturesAt(made, times, width) {
  const size = { width, height: 2 * Math.round((width * made.height) / made.width / 2) };
  const wanted = times.map((t) => frameAt(made, t));
  const found = new Map();
  for (const frames of groupsOf(wanted, made.fps)) {
    for (const [frame, picture] of await decode(made, frames, size)) found.set(frame, picture);
  }
  return { ...size, pictures: wanted.map((frame) => found.get(frame)) };
}
