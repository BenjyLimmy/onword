// Runs the tests of the built-in voice, which are in Python: each file test_*.py is one test here.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { run } from '../../../src/system/index.js';
import { ok, same } from '../../support/assert.js';

const HERE = import.meta.dirname;
const RUNNER = path.join(HERE, 'run.py');
const VOICE = path.join(HERE, '../../../src/voice/qwen/voice.py');

const names = readdirSync(HERE)
  .filter((file) => /^test_.*\.py$/.test(file))
  .map((file) => path.basename(file, '.py'));

for (const name of names) {
  test(`voice: ${name}.py`, async () => {
    const { code, out, err } = await run('uv', ['run', '--offline', '--quiet', RUNNER, name]);
    ok(code === 0, `${name}.py ended with ${code}\n${out}${err}`);
  });
}

test('voice: its tests run with the versions of the packages that it runs with itself', () => {
  const packagesOf = (script) => readFileSync(script, 'utf8').match(/(?<=^# {5}").*(?=",$)/gm);
  const ofTheVoice = packagesOf(VOICE);
  same(
    packagesOf(RUNNER).filter((pinned) => !ofTheVoice.includes(pinned)),
    [],
  );
});
