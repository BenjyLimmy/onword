// What a run that is stopped takes away with it.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { gone } from '../../src/system/index.js';
import { same } from '../support/assert.js';
import { leftUnder, until } from '../support/command.js';
import { settingsFor } from '../support/settings.js';
import { withTempFolder } from '../support/temp-folder.js';

const RUN = fileURLToPath(new URL('../fixtures/run-with-browser.js', import.meta.url));

for (const state of ['running', 'starting'])
  test(`exit: a run that is stopped while its browser is ${state} leaves no scratch, whatever the browser still writes`, () =>
    withTempFolder(async (cache) => {
      const runs = path.join(cache, 'runs');
      const child = spawn(process.execPath, [RUN, state], {
        env: { ...process.env, ...settingsFor(cache) },
        stdio: ['ignore', 'pipe', 'inherit'],
      });
      const ended = once(child, 'exit');
      const browser = Number((await once(child.stdout, 'data'))[0]);
      const written = path.join(runs, String(child.pid), 'browser/index');
      await until(() => existsSync(written), 'the browser writes');
      child.kill('SIGTERM');
      same(await ended, [143, null]);
      await until(() => gone(-browser), 'the browser and its helper are gone');
      same(leftUnder(runs), [], 'scratch:');
    }));
