// Chunks in a row.

import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { ffmpeg, scratch } from '../system/index.js';
import { COPY_BITEXACT, flags } from './ffmpeg-flags.js';

const GROUP = 20;

async function join(files, name, out) {
  const list = path.join(scratch(), `${name}.txt`);
  const quoted = files.map((file) => `file '${file.replace(/'/g, "'\\''")}'`);
  writeFileSync(list, quoted.join('\n'));
  await ffmpeg([...flags('-f concat -safe 0 -i'), list, ...COPY_BITEXACT, out]);
  return out;
}

/** One silent mp4. Opening a file takes ffmpeg a few ms, so groups are joined first. */
export async function joined(chunks) {
  const groups = [];
  for (let i = 0; i < chunks.length; i += GROUP) groups.push(chunks.slice(i, i + GROUP));
  const parts = await Promise.all(
    groups.map((group, i) => join(group, `group-${i}`, path.join(scratch(), `group-${i}.mp4`))),
  );
  return join(parts, 'groups', path.join(scratch(), 'picture.mp4'));
}
