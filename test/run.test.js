// The program that runs the tests: how it ends when there is little to run.
import { spawnSync } from 'node:child_process';
import { copyFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { same } from './support/assert.js';
import { withTempFolder } from './support/temp-folder.js';

const RUNNER = path.join(import.meta.dirname, 'run.js');

/** Runs the runner alone in a folder with these test files. @returns {(...words: string[]) => number} its exit code */
const runnerIn = (folder, files) => {
  // alone: it works before there is a program to test
  copyFileSync(RUNNER, path.join(folder, 'run.mjs'));
  for (const [name, text] of Object.entries(files)) writeFileSync(path.join(folder, name), text);
  // a runner that knows it is inside a test runs nothing
  const { NODE_TEST_CONTEXT, ...env } = process.env;
  return (...words) =>
    spawnSync(process.execPath, ['run.mjs', ...words], { cwd: folder, env }).status;
};

const PASSES = "require('node:test').test('one', () => {});";
const FAILS = "require('node:test').test('two', () => { throw new Error('no'); });";

test('tests: where there is no test yet, all have passed', () =>
  withTempFolder((folder) => {
    const run = runnerIn(folder, {});
    same([run(), run('--group=node'), run('--group=make')], [0, 0, 0]);
    same(run('word'), 1, 'a word that finds nothing:');
  }));

test('tests: a word that finds nothing, a test that fails and a group that does not exist end with 1', () =>
  withTempFolder((folder) => {
    const run = runnerIn(folder, { 'a.test.js': PASSES, 'b.test.js': FAILS });
    same([run('a.test'), run('one'), run('b.test'), run()], [0, 0, 1, 1]);
    same([run('word'), run('--group=nothing')], [1, 1]);
  }));
