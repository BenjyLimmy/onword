// Film to video, in chunks of a second. They are kept by the hashes of their display lists, so only
// what changed is drawn; ffmpeg encodes each by itself, and they are joined without encoding again.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, utimesSync } from 'node:fs';
import path from 'node:path';
import { CACHE, ROOT, run, sideBySide } from '../system/index.js';
import { encode } from './encode.js';
import { slotFiles } from './painters.js';
import { rowsOf } from './shape.js';

const CHUNKS = path.join(CACHE, 'chunks');
const MOST_ENCODERS = 12;
// superfast is a little closer to the frames, and its files are about twice as large; the presets after veryfast
// take longer and save nothing
export const FULL = { fps: 60, preset: 'veryfast', crf: 16 };
/** Folders whose files decide what a chunk looks like. */
const PAINTERS = ['src/draw', 'src/render', 'assets/fonts'];
const SAMPLES = [0.21, 0.5, 0.83]; // of the film: where the workers are compared
const SHORTEST_S = 0.4;

/** Everything that decides what a chunk looks like, apart from its display lists. */
async function basisOf(view, how, theme, rows) {
  const sum = createHash('sha256');
  sum.update(JSON.stringify([view.version, view.revision, how, theme, rows]));
  for (const folder of PAINTERS) {
    for (const file of readdirSync(path.join(ROOT, folder)).sort())
      sum.update(readFileSync(path.join(ROOT, folder, file)));
  }
  const { out } = await run('ffmpeg', ['-version']);
  return sum.update(out.split('\n')[0]).digest('hex');
}

/** Lets every worker build the film. Returns the number of its frames. */
async function openFilm(paint, film) {
  const isOne = (list) => list.every((value) => value === list[0]);
  const durations = await paint.all('open', film);
  const frames = Math.round(durations[0] * film.fps);
  const samples = await Promise.all(
    SAMPLES.map((share) => {
      const from = Math.floor(share * frames);
      return paint.all('hash', { from, to: from + 1 });
    }),
  );
  if (!isOne(durations) || !samples.every((hashes) => isOne(hashes.flat())))
    throw new Error(
      'the film is not the same every time it is built: a film file must not use Math.random or the time of day',
    );
  return frames;
}

async function hashFrames(paint, frames) {
  const share = Math.ceil(frames / paint.count);
  const parts = await paint.all('hash', (worker) => ({
    from: Math.min(frames, worker * share),
    to: Math.min(frames, (worker + 1) * share),
  }));
  const undrawn = (await paint.all('undrawn')).flat();
  if (undrawn.length) {
    const t = Math.min(...undrawn);
    const error = new Error(`something in the picture at ${t.toFixed(2)} s cannot be drawn`);
    throw Object.assign(error, { undrawnAt: t });
  }
  return parts.flat();
}

/** Chunks begin with every line and each second after it: a line that is moved keeps its chunks. */
function beginnings(frames, cuts, fps) {
  const marks = [...new Set([0, ...cuts])].filter((cut) => cut < frames).sort((a, b) => a - b);
  return marks.flatMap((from, i) => {
    const to = marks[i + 1] ?? frames;
    const starts = [from];
    for (let frame = from + fps; to - frame > fps * SHORTEST_S; frame += fps) starts.push(frame);
    return starts;
  });
}

/** The file of every chunk, and the jobs for those that are not there yet. */
function planChunks(hashes, starts, basis) {
  const jobs = new Map();
  const now = new Date();
  const chunks = starts.map((from, i) => {
    const list = hashes.slice(from, starts[i + 1]);
    const key = createHash('sha256').update(basis).update(list.join()).digest('hex').slice(0, 32);
    const out = path.join(CHUNKS, key.slice(0, 2), `${key}.mp4`);
    if (existsSync(out)) utimesSync(out, now, now);
    else if (!jobs.has(out)) {
      const same = list.map((hash, k) => k > 0 && hash === list[k - 1]);
      jobs.set(out, { out, from, same, frames: list.length });
    }
    return out;
  });
  return { chunks, jobs: [...jobs.values()] };
}

/** Returns a function that starts a job when the one it was given before has ended. */
function takingTurns() {
  let last = Promise.resolve();
  return (work) => {
    const next = last.then(work);
    last = next.catch(() => {});
    return next;
  };
}

/** More slots than workers: while ffmpeg reads one file, its worker draws into another. */
async function drawChunks(view, paint, jobs, how) {
  const count = Math.min(jobs.length, sideBySide(MOST_ENCODERS) + paint.count);
  if (!count) return;
  const marks = Array.from({ length: count }, (_, slot) =>
    `film-slot-${slot}-${process.pid}`.padEnd(32, '.'),
  );
  await Promise.all(marks.map((mark, id) => paint.call(id % paint.count, 'slot', { id, mark })));
  const queue = [...jobs];
  // a worker draws for one slot at a time
  const turns = Array.from({ length: paint.count }, takingTurns);
  const fill = async (file, slot) => {
    const worker = slot % paint.count;
    const drawNext = () =>
      turns[worker](async () => {
        const job = queue.shift();
        if (!job) return null;
        const { from, same } = job;
        return { job, bytes: await paint.call(worker, 'pack', { slot, from, same }) };
      });
    for (let drawn = await drawNext(); drawn; drawn = await drawNext())
      await encode(file, drawn.bytes, drawn.job, how);
  };
  await Promise.all(slotFiles(view.profile, marks).map(fill));
}

/**
 * @param {object} view from openPage
 * @param {object} paint from painters
 * @param {{ file: string, voice?: object[], theme: string, captions?: boolean, cuts?: number[], how?: object }} film
 *   cuts: the seconds at which a line begins
 * @returns {Promise<object>} chunks: mp4 files of about a second, in order; starts: the first frame
 *   of each; rows: how high a frame is; captions: what the strip below the picture says, and when
 */
export async function render(
  view,
  paint,
  { file, voice, theme, captions = false, cuts = [], how = FULL },
) {
  const { fps } = how;
  const rows = rowsOf(captions);
  const basis = basisOf(view, how, theme, rows);
  const frames = await openFilm(paint, { url: view.url(file), voice, theme, captions, fps });
  const hashes = await hashFrames(paint, frames);
  const starts = beginnings(
    frames,
    cuts.map((seconds) => Math.round(seconds * fps)),
    fps,
  );
  const { chunks, jobs } = planChunks(hashes, starts, await basis);
  await drawChunks(view, paint, jobs, how);
  const drawn = jobs.flatMap((job) => job.same).filter((same) => !same).length;
  const said = await paint.call(0, 'captions');
  return { chunks, starts, frames, hashes, how, rows, captions: said, made: jobs.length, drawn };
}
