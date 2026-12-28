// Many chunks in a row: each picture stands at its time, also behind the last join.
import { statSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { same } from '../support/assert.js';
import { cache } from '../support/own-cache.js';

const { encode } = await import('../../src/render/encode.js');
const { FULL, joined } = await import('../../src/render/index.js');
const { ffmpeg, run } = await import('../../src/system/index.js');

const TICKS = 15360 / FULL.fps;
const LENGTHS = [25, 26, 27, 28, 29, 31];

test('join: 240 chunks of uneven length keep every picture at its time', async () => {
  const raw = path.join(cache, 'pictures.h264');
  const source = `testsrc2=s=160x90:r=${FULL.fps},format=yuv420p`;
  await ffmpeg(['-f', 'lavfi', '-i', source, '-frames:v', '40', '-f', 'h264', raw]);
  const files = LENGTHS.map((frames) => path.join(cache, `chunk-${frames}.mp4`));
  for (const [i, frames] of LENGTHS.entries())
    await encode(raw, statSync(raw).size, { out: files[i], frames }, FULL);

  const film = await joined(Array.from({ length: 240 }, (_, i) => files[i % files.length]));
  const show = '-v error -select_streams v -show_entries packet=pts -of csv=p=0'.split(' ');
  const { out } = await run('ffprobe', [...show, film]);
  const times = out.split('\n').flatMap((line) => (line ? [Number.parseInt(line, 10)] : []));
  times.sort((a, b) => a - b);

  same(times.length, 40 * LENGTHS.reduce((sum, frames) => sum + frames, 0));
  same(
    times.filter((time, frame) => time - times[0] !== frame * TICKS),
    [],
  );
});
