// Child programs of this run. None outlives it.
import { spawn } from 'node:child_process';
import { atExit } from './exit.js';

const pids = new Map(); // pid -> whether it leads a process group of its own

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
    pids.set(child.pid, true);
    child.once('exit', () => pids.delete(child.pid));
  }
  return child;
}

/** A process that was started elsewhere, by its number. */
export const adopt = (pid) => {
  pids.set(pid, false);
};

export function stop(pid) {
  if (!pids.has(pid)) return;
  try {
    process.kill(pids.get(pid) ? -pid : pid, 'SIGKILL');
  } catch {
    /* it has ended */
  }
  pids.delete(pid);
}

atExit(() => {
  for (const pid of [...pids.keys()]) stop(pid);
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
