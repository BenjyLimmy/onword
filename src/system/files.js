// The scratch folder of this run, and files that are there whole or not at all.
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { atExit } from './exit.js';
import { CACHE } from './folders.js';
import { gone } from './processes.js';

const RUNS = path.join(CACHE, 'runs');
const REMOVE_FOR_MS = 3000;
const RETRY_MS = 40;
const unfinished = new Set();
let folder = null;

atExit(() => {
  for (const part of unfinished) rmSync(part, { force: true });
  if (!folder) return;
  const mine = folder;
  folder = null;
  remove(mine);
});

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** The helpers of a browser that was just stopped write for a moment longer, so this tries again. What is left even then goes with the next run. */
export function remove(dir) {
  const until = performance.now() + REMOVE_FOR_MS;
  while (true) {
    try {
      rmSync(dir, { recursive: true, force: true });
      return;
    } catch {
      if (performance.now() > until) return;
    }
    sleep(RETRY_MS);
  }
}

/** The scratch folder of this run. Folders of runs that were killed are removed on the way. */
export function scratch() {
  if (folder) return folder;
  mkdirSync(RUNS, { recursive: true });
  for (const name of readdirSync(RUNS)) if (gone(Number(name))) remove(path.join(RUNS, name));
  folder = path.join(RUNS, String(process.pid));
  remove(folder);
  mkdirSync(folder, { recursive: true });
  return folder;
}

/** Removes what killed runs left of `file`. */
function removeLeftovers(file) {
  const dir = path.dirname(file);
  for (const name of readdirSync(dir)) {
    const [, pid, of] = name.match(/^\.(\d+)-(.+)$/) ?? [];
    if (of === path.basename(file) && gone(Number(pid))) {
      rmSync(path.join(dir, name), { force: true });
    }
  }
}

/** Writes `file` whole or not at all: `write` gets another name beside it, which then becomes this one. */
export async function whole(file, write) {
  const part = path.join(path.dirname(file), `.${process.pid}-${path.basename(file)}`);
  mkdirSync(path.dirname(file), { recursive: true });
  removeLeftovers(file);
  unfinished.add(part);
  try {
    const result = await write(part);
    renameSync(part, file);
    return result;
  } finally {
    rmSync(part, { force: true });
    unfinished.delete(part);
  }
}
