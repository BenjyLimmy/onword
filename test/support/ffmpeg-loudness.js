// A second opinion on the loudness of a wav.
import { spawnSync } from 'node:child_process';

/** What the ebur128 filter of ffmpeg measures. */
export function loudnessByFfmpeg(file) {
  const r = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
    { encoding: 'utf8' },
  );
  const t = r.stderr.slice(r.stderr.lastIndexOf('Summary:'));
  const lufs = /I:\s+(-?[\d.]+|-inf)\s+LUFS/.exec(t);
  const peak = /Peak:\s+(-?[\d.]+|-inf)\s+dBFS/.exec(t);
  if (!lufs || !peak)
    throw new Error(`ffmpeg ebur128 gave no summary for ${file}:\n${r.stderr.slice(-400)}`);
  const num = (s) => (s === '-inf' ? -Infinity : Number(s));
  return { lufs: num(lufs[1]), peak: num(peak[1]) };
}
