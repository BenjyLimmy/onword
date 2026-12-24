// The scratch folder of a run, and files that are there whole or not at all.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { cache } from '../support/own-cache.js';

const { scratch, whole } = await import('../../src/system/index.js');

/** The number of a process that has ended. */
const endedPid = () => spawnSync(process.execPath, ['--version']).pid;

test('files: one that is being written has another name beside it until it is whole', async () => {
  const file = path.join(cache, 'whole', 'a.txt');
  await whole(file, (part) => {
    writeFileSync(part, 'half');
    ok(!existsSync(file), 'it is there before it is whole');
    same(path.dirname(part), path.dirname(file), 'a rename is only whole inside one folder:');
    writeFileSync(part, 'whole');
  });
  same([readFileSync(file, 'utf8'), readdirSync(path.dirname(file))], ['whole', ['a.txt']]);
});

test('files: when writing fails, the old file stays and nothing else is left', async () => {
  const file = path.join(cache, 'failing', 'a.txt');
  await whole(file, (part) => writeFileSync(part, 'old'));
  const writing = whole(file, (part) => {
    writeFileSync(part, 'half');
    throw new Error('the disk is full');
  });
  const { message } = await writing.catch((error) => error);
  same(message, 'the disk is full');
  same([readFileSync(file, 'utf8'), readdirSync(path.dirname(file))], ['old', ['a.txt']]);
});

test('files: halves that a killed run left are taken away, those of a run that goes on are not', async () => {
  const folder = path.join(cache, 'halves');
  mkdirSync(folder);
  const dead = `.${endedPid()}-a.txt`;
  const alive = `.${process.ppid}-a.txt`;
  const ofAnother = `.${endedPid()}-b.txt`;
  for (const name of [dead, alive, ofAnother]) writeFileSync(path.join(folder, name), 'half');
  await whole(path.join(folder, 'a.txt'), (part) => writeFileSync(part, 'whole'));
  same(readdirSync(folder).sort(), [alive, ofAnother, 'a.txt'].sort());
});

test('scratch: a run has a folder of its own, and takes away those of runs that were killed', () => {
  const runs = path.join(cache, 'runs');
  const dead = path.join(runs, String(endedPid()));
  const alive = path.join(runs, String(process.ppid));
  for (const folder of [dead, alive]) mkdirSync(folder, { recursive: true });
  const mine = scratch();
  same(mine, path.join(runs, String(process.pid)));
  same([dead, alive, mine].map(existsSync), [false, true, true]);
  same(scratch(), mine, 'asked again:');
});
