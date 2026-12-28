// The program that runs the tests: how it ends when there is little to run.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from './support/assert.js';
import { withTempFolder } from './support/temp-folder.js';

const RUNNER = path.join(import.meta.dirname, 'run.js');

/** Runs the runner alone in a folder with these test files. @returns {(...words: string[]) => number} its exit code, its output in `.out` */
const runnerIn = (folder, files) => {
  // alone: it works before there is a program to test
  copyFileSync(RUNNER, path.join(folder, 'run.mjs'));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
    writeFileSync(path.join(folder, name), text);
  }
  // a runner that knows it is inside a test runs nothing
  const { NODE_TEST_CONTEXT, ...env } = process.env;
  const run = (...words) => {
    const options = { cwd: folder, env, encoding: 'utf8' };
    const { status, stdout, stderr } = spawnSync(process.execPath, ['run.mjs', ...words], options);
    run.out = stdout + stderr;
    return status;
  };
  return run;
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

test('tests: a file is found with test/ in front of it or with its name alone', () =>
  withTempFolder((folder) => {
    const run = runnerIn(folder, { 'parts/a.test.js': PASSES, 'parts/b.test.js': FAILS });
    for (const word of ['parts/a.test.js', 'a.test.js', './test/parts/a.test.js', 'test/parts/a']) {
      same(run(word), 0, `${word}: ${run.out}`);
    }
  }));

test('tests: a path or a test file that fits no file is refused before a test runs, with the nearest', () =>
  withTempFolder((folder) => {
    const run = runnerIn(folder, { 'parts/system.test.js': FAILS, 'draw/text.test.js': FAILS });
    for (const word of ['test/parts/sytem.test.js', 'sytem.test.js', 'part/sytem']) {
      same(run(word), 1, word);
      ok(run.out.includes(`no test file fits "${word}"`), run.out);
      ok(/nearest: parts\/system\.test\.js/.test(run.out), run.out);
      ok(!/passed|FAILED/.test(run.out), `a test ran: ${run.out}`);
    }
    same(run('--group=make', 'draw/text.test.js'), 1);
    ok(/draw\/text\.test\.js is in the group node/.test(run.out), run.out);
  }));

test('tests: of several files each one runs, and a word that fits none stops all of them', () =>
  withTempFolder((folder) => {
    const run = runnerIn(folder, {
      'parts/a.test.js': PASSES,
      'draw/b.test.js': PASSES,
      'draw/c.test.js': FAILS,
    });
    same(run('parts/a.test.js', 'draw/b'), 0, run.out);
    ok(/^2 of 2 passed/m.test(run.out), run.out);
    same(run('draw/b', 'draw'), 1, 'a file that fails, named second:');
    ok(/^1 of 2 passed/m.test(run.out), `a file that two words fit runs once: ${run.out}`);
    for (const word of ['draw/bb.test.js', 'nothing']) {
      same(run('parts/a.test.js', word), 1, word);
      ok(run.out.includes(`no test file fits "${word}"`), run.out);
      ok(!/passed|FAILED/.test(run.out), `a test ran: ${run.out}`);
    }
  }));

test('tests: what a test writes with console.log is shown', () =>
  withTempFolder((folder) => {
    const says = "require('node:test').test('one', () => console.log('seen', 6 * 7));";
    const run = runnerIn(folder, { 'a.test.js': says });
    same(run(), 0, run.out);
    ok(/^seen 42$/m.test(run.out), run.out);
  }));
