// make that is stopped half way leaves nothing behind.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { gone } from '../../src/system/processes.js';
import { ok, same } from '../support/assert.js';
import { filesUnder, onword, SMALL_FILM } from '../support/command.js';
import { withTempFolder } from '../support/temp-folder.js';

/** A file that is being written has the pid of its process before its name. */
const isHalf = (file) => /^\.\d/.test(path.basename(file));

for (const [signal, exitCode] of [
  ['SIGINT', 130],
  ['SIGTERM', 143],
  ['SIGHUP', 129],
])
  test(`make: stopped by ${signal} while it draws, it leaves no process, no scratch and no file`, () =>
    withTempFolder(async (cache) => {
      const mp4 = path.join(cache, 'small.mp4');
      let stopping = false;
      const stopWhenDrawing = (child, out) => {
        if (stopping || !/^check/m.test(out)) return;
        stopping = true;
        const timer = setInterval(() => {
          if (!filesUnder(path.join(cache, 'chunks')).some(isHalf)) return;
          clearInterval(timer);
          child.kill(signal);
        }, 1);
      };
      const { code, pid, out } = await onword(['make', SMALL_FILM, '--out', mp4], {
        cache,
        onOutput: stopWhenDrawing,
      });
      same(code, exitCode, out);
      ok(gone(pid), 'it still runs');
      ok(!existsSync(mp4), 'an mp4 is there');
      same(filesUnder(cache).filter(isHalf), [], 'half files:');
      same(readdirSync(path.join(cache, 'runs')), [], 'scratch:');
      const { stdout } = spawnSync('pgrep', ['-f', cache], { encoding: 'utf8' });
      same(stdout, '', 'processes of it still run:');
    }));
