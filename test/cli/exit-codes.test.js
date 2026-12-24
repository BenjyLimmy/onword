// How a command ends when it cannot go on.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { SMALL_FILM } from '../support/command.js';
import { command } from '../support/in-process.js';
import { cache } from '../support/own-cache.js';
import { TEST_VOICE } from '../support/settings.js';
import { withEnv } from '../support/with-env.js';

const REFUSED = 2;

test('commands: the code of a voice that was replaced by a newer job is 4', async () => {
  const fails = { TEST_VOICE_FAILS: '4', TEST_VOICE_SAYS: 'replaced' };
  const { code, out } = await withEnv(fails, () =>
    command('voice', SMALL_FILM, '--voice', TEST_VOICE),
  );
  same(code, 4, out);
  ok(/a newer job for this film has its place/.test(out), out);
});

test('commands: a film with a problem ends with 1', async () => {
  const file = path.join(cache, 'silent.js');
  writeFileSync(file, "import { film } from 'onword';\nexport default film('Silent', () => {});\n");
  const { code, out } = await command('make', file);
  same(code, 1, out);
});

test('commands: a folder in the place of a film is told as what it is', async () => {
  const folder = path.join(cache, 'folder.js');
  mkdirSync(folder);
  const { code, out } = await command('check', folder);
  same([code, out], [REFUSED, `${folder} is a folder: give the film file in it`]);
});

test('commands: an error nobody expected is told in one line, with its stack only for ONWORD_DEBUG', async () => {
  const noText = { toString: null }; // no file has such a name
  const plain = await command('check', noText);
  same([plain.code, plain.out.split('\n').length], [REFUSED, 1], plain.out);
  ok(plain.out.endsWith('(ONWORD_DEBUG=1 shows where)'), plain.out);
  const debug = await withEnv({ ONWORD_DEBUG: '1' }, () => command('check', noText));
  same([debug.code, debug.out.includes('\n    at ')], [REFUSED, true], debug.out);
});
