// The films whose lines `check` wants spoken: a small file for each one that waits, and one process that works through them.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  closeSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { CACHE, gone, ROOT, start, whole } from '../system/index.js';

const CLI = path.join(ROOT, 'bin/onword.js');
const WAITING = path.join(CACHE, 'waiting');
const WORKER = path.join(WAITING, 'worker'); // holds the pid of the process that works through them

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** In the order in which they came. */
const waiting = () =>
  readdirSync(WAITING)
    .filter((name) => /^[0-9a-f]+\.json$/.test(name))
    .map((name) => ({ name, ...readJson(path.join(WAITING, name)) }))
    .filter(({ film }) => film)
    .sort((a, b) => a.came - b.came);

/**
 * Has the lines of a film spoken by another process. A film that waits already keeps its place.
 * @param {{ film: string, log: string, voice: string }} job log: the file for what is said meanwhile
 */
export async function speakLater({ film, log, voice }) {
  mkdirSync(WAITING, { recursive: true });
  const name = createHash('sha1').update(film).digest('hex').slice(0, 12);
  const file = path.join(WAITING, `${name}.json`);
  const came = readJson(file)?.came ?? Date.now();
  await whole(file, (part) =>
    writeFileSync(part, JSON.stringify({ film, log, voice, folder: process.cwd(), came })),
  );
  spawn(process.execPath, [CLI, 'voice'], { detached: true, stdio: 'ignore' }).unref();
}

/** Whether this process is now the one that works through them: not when another one is at it. */
function takeOver() {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      writeFileSync(WORKER, String(process.pid), { flag: 'wx' });
      return true;
    } catch {
      // a file without a number counts as one of a process that is still there
      if (!gone(Number(readJson(WORKER) || process.ppid))) return false;
      rmSync(WORKER, { force: true });
    }
  }
  return false;
}

/** Speaks one film in a process of its own, whose output goes to the film's log. */
async function speakOne({ film, log, voice, folder }) {
  const output = openSync(log, 'w');
  // in the folder where it was asked for: the command of a voice may name a file there
  const child = start(process.execPath, [CLI, 'voice', film, '--voice', voice], {
    stdio: ['ignore', output, output],
    cwd: folder,
  });
  closeSync(output);
  await new Promise((done) => {
    child.once('close', done);
    child.once('error', done);
  });
}

/** Speaks all films that wait. Ends at once when another process does this already. */
export async function speakWaiting() {
  mkdirSync(WAITING, { recursive: true });
  while (waiting().length && takeOver()) {
    try {
      for (let [next] = waiting(); next; [next] = waiting()) {
        rmSync(path.join(WAITING, next.name), { force: true });
        await speakOne(next);
      }
    } finally {
      rmSync(WORKER, { force: true });
    }
  }
}
