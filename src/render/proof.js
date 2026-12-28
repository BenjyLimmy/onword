// Proves an mp4 from what is in it.

import { run } from '../system/index.js';
import { readLayout } from './boxes.js';
import { chapterFaults } from './chapters.js';
import { flags } from './ffmpeg-flags.js';

const COLOURS = ['color_range', 'color_space', 'color_transfer', 'color_primaries'];
const BT709 = 'tv,bt709,bt709,bt709';
const LUFS = -16;
const QUIET = flags('-v error -nostdin');

async function probe(file) {
  const stream = `codec_type,codec_name,width,height,nb_frames,duration,r_frame_rate,${COLOURS}`;
  const { out } = await run('ffprobe', [
    ...flags(`-v error -show_entries stream=${stream}:format_tags=title -show_chapters -of json`),
    file,
  ]);
  const { streams = [], chapters = [], format } = JSON.parse(out || '{}');
  const ofKind = (kind) => streams.find((stream) => stream.codec_type === kind);
  const title = format?.tags?.title;
  return { video: ofKind('video'), audio: ofKind('audio'), chapters, title };
}

async function pictureSum(file) {
  const { out } = await run('ffmpeg', [
    ...QUIET,
    '-i',
    file,
    ...flags('-map 0:v -c copy -f md5 -'),
  ]);
  return out;
}

async function measureSound(file) {
  const { err } = await run('ffmpeg', [
    ...flags('-hide_banner -nostdin -nostats -i'),
    file,
    ...flags('-map 0:a -af ebur128=peak=sample:framelog=quiet -f null -'),
  ]);
  const lufs = err.match(/I:\s+(-?[\d.]+) LUFS/g)?.at(-1);
  const peak = err.match(/Peak:\s+(-?[\d.]+|-inf) dBFS/)?.[1];
  return {
    lufs: Number(lufs?.match(/-?[\d.]+/)[0]),
    peak: Number(peak?.replace('-inf', '-99')),
  };
}

async function readSubtitles(file) {
  const { out } = await run('ffmpeg', [...QUIET, '-i', file, ...flags('-map 0:s -f srt -')]);
  return out
    .split(/\r?\n\r?\n+/)
    .map((block) => block.split(/\r?\n/).slice(2).join(' ').trim())
    .filter(Boolean);
}

function videoFaults(video, { width, height, frames, fps }) {
  const wrong = [];
  if (video?.width !== width || video?.height !== height)
    wrong.push(`it is ${video?.width} × ${video?.height} px, and not ${width} × ${height}`);
  const seconds = frames / fps;
  if (Number(video?.nb_frames) !== frames)
    wrong.push(`it has ${video?.nb_frames} frames, and the film ${frames}`);
  if (Math.abs(video?.duration - seconds) > 1 / fps)
    wrong.push(`the picture lasts ${video?.duration} s, and the film ${seconds.toFixed(3)} s`);
  if (COLOURS.map((name) => video?.[name]).join() !== BT709)
    wrong.push('its colours are not marked BT.709');
  return wrong;
}

function soundFaults({ lufs, peak }, { audio, video, fps, hasVoice }) {
  const wrong = [];
  if (Math.abs(audio.duration - video.duration) > 1 / fps)
    wrong.push(`the sound lasts ${audio.duration} s, and the picture ${video.duration} s`);
  if (hasVoice && !(Math.abs(lufs - LUFS) <= 0.5))
    wrong.push(`its loudness is ${lufs} LUFS, not ${LUFS}`);
  if (!(peak <= -1)) wrong.push(`its peak is ${peak} dBFS, above -1`);
  return wrong;
}

function subtitleFaults(said, subs) {
  const at = subs.findIndex(({ text }, i) => text !== said[i]);
  if (at < 0 && said.length === subs.length) return [];
  return [`its subtitle ${at + 1} is "${said[at]}", and the script says "${subs[at]?.text}"`];
}

/** What is wrong with the file. Its picture must be, byte for byte, the one provePictures saw. */
export async function proveFile(file, expected) {
  const { picture, fps, title, subs = [], chapters = [], sound } = expected;
  const { indexFirst, subtitlesOn } = readLayout(file);
  const [found, sum, provenSum, measured, said] = await Promise.all([
    probe(file),
    pictureSum(file),
    pictureSum(picture),
    sound && measureSound(file),
    subs.length ? readSubtitles(file) : [],
  ]);
  const { video, audio } = found;
  const wrong = [];
  if (!indexFirst) wrong.push('the index is at the end, so it cannot start while it loads');
  if (!sum || sum !== provenSum)
    wrong.push('its picture is not the one that was compared with the film');
  wrong.push(...videoFaults(video, expected));
  if (found.title !== title) wrong.push(`its title is "${found.title}"`);
  wrong.push(...chapterFaults(found.chapters, chapters));
  if (audio && !sound) wrong.push('it has sound, and none was made');
  if (sound && !audio) wrong.push('it has no sound');
  const heard = sound && audio ? measured : null;
  if (heard) wrong.push(...soundFaults(heard, { audio, video, fps, hasVoice: sound.voice }));
  if (subs.length) {
    wrong.push(...subtitleFaults(said, subs));
    if (subtitlesOn) wrong.push('its subtitles start on');
  }
  return { wrong, lufs: heard?.lufs, peak: heard?.peak };
}
