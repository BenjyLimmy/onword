// clean: what no film has used for a month goes, everything else stays.
import { mkdirSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { filesUnder } from '../support/command.js';
import { command } from '../support/in-process.js';
import { cache } from '../support/own-cache.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function put(file, daysAgo) {
  const full = path.join(cache, file);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, 'x'.repeat(1000));
  const date = new Date(Date.now() - daysAgo * DAY_MS);
  utimesSync(full, date, date);
}

test('clean: files not used for 30 days go, with folders that are empty then; younger ones and the lock of the voice stay', async () => {
  put('chunks/old/a.h264', 31);
  put('sound/old.wav', 40);
  put('sound/young.wav', 29);
  put('voice/lock', 99);
  put('waiting/film.json', 99);

  const { code, out } = await command('clean');
  same(code, 0, out);
  ok(/^2 files not used for 30 days removed/.test(out), out);
  const left = ['chunks', 'sound', 'voice', 'waiting'].flatMap((folder) =>
    filesUnder(path.join(cache, folder)),
  );
  same(left, ['young.wav', 'lock', 'film.json']);
});
