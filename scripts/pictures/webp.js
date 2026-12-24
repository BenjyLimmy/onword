// Turns PNGs into WebP without loss, with the two programs of libwebp.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Stop, scratch } from '../../src/system/index.js';

function run(program, args) {
  const { error, status, stderr } = spawnSync(program, args, { encoding: 'utf8' });
  if (error?.code === 'ENOENT') {
    throw new Stop(`${program} is missing: brew install webp, or apt install webp`);
  }
  if (error || status) throw new Error(`${program} failed: ${error?.message ?? stderr}`);
}

function saved(name, png) {
  const file = path.join(scratch(), name);
  writeFileSync(file, Buffer.from(png, 'base64'));
  return file;
}

/** @param {string} png in base64 */
export function savePicture(file, png) {
  mkdirSync(path.dirname(file), { recursive: true });
  run('cwebp', ['-quiet', '-lossless', '-z', '9', saved('still.png', png), '-o', file]);
}

/** @param {{ png: string, ms: number }[]} frames */
export function saveClip(file, frames) {
  mkdirSync(path.dirname(file), { recursive: true });
  let end = 0;
  const args = frames.flatMap(({ png, ms }, i) => {
    const start = Math.round(end); // the file counts whole milliseconds, and their errors may not add up
    end += ms;
    return ['-d', String(Math.round(end) - start), '-m', '6', saved(`frame-${i}.png`, png)];
  });
  run('img2webp', ['-min_size', '-loop', '0', ...args, '-o', file]);
}
