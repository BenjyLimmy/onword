// Programs that a run starts, and that none outlives it.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { same } from '../support/assert.js';
import { until } from '../support/command.js';
import { withTempFolder } from '../support/temp-folder.js';

const { gone, run, start, stop } = await import('../../src/system/index.js');

const node = (code, options) => run(process.execPath, ['-e', code], options);

test('run: gives the code, the output and the errors of a program', async () => {
  const { code, out, err } = await node(
    "console.log('a'); console.error('b'); process.exitCode = 3",
  );
  same([code, out, err], [3, 'a\n', 'b\n']);
});

test('run: every line of the output is heard as it comes, a half one when it is whole', async () => {
  const heard = [];
  await node("process.stdout.write('one\\ntw'); process.stdout.write('o\\n')", {
    heard: (line) => heard.push(line),
  });
  same(heard, ['one', 'two']);
});

test('run: a program that is not there is told by its name', async () => {
  const { message } = await run('no-such-program', []).catch((error) => error);
  same(message, 'no-such-program is not installed, or not in PATH');
});

test('stop: ends a program together with what it has started itself', () =>
  withTempFolder(async (folder) => {
    const note = path.join(folder, 'pid');
    const child = start('sh', ['-c', `sleep 100 & echo $! > "${note}"; wait`]);
    await until(() => existsSync(note) && readFileSync(note, 'utf8').endsWith('\n'), 'it runs');
    const grandchild = Number(readFileSync(note, 'utf8'));
    stop(child.pid);
    await until(() => gone(grandchild), 'what it started is gone');
    await until(() => gone(child.pid), 'it is gone');
  }));
