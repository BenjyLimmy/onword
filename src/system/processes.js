// Child programs of this run. None outlives it.
import { spawn } from 'node:child_process';
import { atExit } from './exit.js';

const pids = new Set(); // each leads a process group of its own

export const gone = (pid) => {
  try {
    process.kill(pid, 0);
    return false;
  } catch (error) {
    return error.code === 'ESRCH';
  }
};

/** Its own process group, so that what it starts itself ends with it. */
export function start(command, args, options = {}) {
  const child = spawn(command, args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    ...options,
    detached: true,
  });
  if (child.pid) {
    pids.add(child.pid);
    child.once('exit', () => pids.delete(child.pid));
  }
  return child;
}

/** A process that was started elsewhere, by its number. It leads a process group of its own too, as the browser does that playwright starts. */
export const adopt = (pid) => {
  pids.add(pid);
};

/** Ends a program with everything it has started. A helper of the browser that outlives it writes once more, and makes the folder for that again when it is gone. */
export function stop(pid) {
  if (!pids.has(pid)) return;
  try {
    process.kill(-pid, 'SIGKILL');
  } catch {
    /* it has ended */
  }
  pids.delete(pid);
}

atExit(() => {
  for (const pid of [...pids]) stop(pid);
});

/** Calls `heard` with every whole line of a stream. */
function lineByLine(stream, heard) {
  let rest = '';
  stream.on('data', (chunk) => {
    const lines = (rest + chunk).split('\n');
    rest = lines.pop();
    for (const line of lines) heard(line);
  });
}

/** `heard` gets every line of the output as it comes. @returns {Promise<{ code: number, signal, out: string | Buffer, err: string }>} */
export function run(command, args, { raw = false, heard, ...options } = {}) {
  return new Promise((done, fail) => {
    const child = start(command, args, options);
    const out = [];
    const err = [];
    child.stdout?.on('data', (chunk) => out.push(chunk));
    if (heard && child.stdout) lineByLine(child.stdout, heard);
    child.stderr?.on('data', (chunk) => err.push(chunk));
    child.once('error', (error) =>
      fail(
        error.code === 'ENOENT' ? new Error(`${command} is not installed, or not in PATH`) : error,
      ),
    );
    child.once('close', (code, signal) =>
      done({
        code: code ?? 128,
        signal,
        out: raw ? Buffer.concat(out) : Buffer.concat(out).toString(),
        err: Buffer.concat(err).toString(),
      }),
    );
  });
}

export async function ffmpeg(args, options) {
  const { code, out, err } = await run(
    'ffmpeg',
    ['-hide_banner', '-nostdin', '-v', 'error', '-y', ...args],
    options,
  );
  if (code) throw new Error(`ffmpeg failed: ${err.trim().split('\n').slice(-3).join(' | ')}`);
  return out;
}
