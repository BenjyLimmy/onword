// Puts picture, sound and subtitles into one mp4.

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { ffmpeg, scratch } from '../system/index.js';
import { turnSubtitlesOff } from './boxes.js';
import { flags } from './ffmpeg-flags.js';

const digits = (n, count) => String(n).padStart(count, '0');

function timestamp(seconds) {
  const ms = Math.round(seconds * 1000);
  const hours = digits(Math.floor(ms / 3.6e6), 2);
  const minutes = digits(Math.floor(ms / 6e4) % 60, 2);
  return `${hours}:${minutes}:${digits(Math.floor(ms / 1000) % 60, 2)},${digits(ms % 1000, 3)}`;
}

function writeSrt(subs) {
  const file = path.join(scratch(), 'subtitles.srt');
  const entries = subs.map(
    ({ from, to, text }, i) => `${i + 1}\n${timestamp(from)} --> ${timestamp(to)}\n${text}\n`,
  );
  writeFileSync(file, entries.join('\n'));
  return file;
}

/** @param {{ picture: string, sound?: string, subs?: object[], title: string }} parts */
export async function assemble({ picture, sound, subs = [], title }, out) {
  const inputs = [[picture, 'v']];
  if (sound) inputs.push([sound, 'a']);
  if (subs.length) inputs.push([writeSrt(subs), 's']);
  await ffmpeg([
    ...inputs.flatMap(([file]) => ['-i', file]),
    ...inputs.flatMap(([, kind], i) => ['-map', `${i}:${kind}`]),
    ...flags('-c copy -c:s mov_text -map_metadata -1 -metadata'),
    `title=${title}`,
    ...flags('-metadata:s:a language=eng -metadata:s:s language=eng -disposition:s 0'),
    ...flags('-fflags +bitexact -movflags +faststart'),
    out,
  ]);
  if (subs.length) turnSubtitlesOff(out);
}
