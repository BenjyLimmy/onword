// Films that wait for the voice are spoken one at a time.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { same } from '../support/assert.js';
import { filesUnder, onword, SMALL_FILM, until } from '../support/command.js';
import { TEST_VOICE } from '../support/settings.js';
import { withTempFolder } from '../support/temp-folder.js';

test('check: of many films that wait for the voice one is spoken at a time, by one process, and each once', () =>
  withTempFolder(async (cache) => {
    const log = path.join(cache, 'voice.log');
    const gate = path.join(cache, 'speak now');
    const heard = () => (existsSync(log) ? readFileSync(log, 'utf8') : '');
    const waiting = () =>
      filesUnder(path.join(cache, 'waiting')).filter((file) => file.endsWith('.json'));

    const check = (name) => {
      const file = path.join(cache, `${name}.js`);
      // a film of its own: the voice keeps what it has spoken
      const text = readFileSync(SMALL_FILM, 'utf8').replace(
        'Nobody typed',
        `Nobody called ${name} typed`,
      );
      writeFileSync(file, text);
      const env = { ONWORD_VOICE: TEST_VOICE, TEST_VOICE_LOG: log, TEST_VOICE_GATE: gate };
      return onword(['check', file], { cache, env });
    };
    await Promise.all(['ada', 'ben', 'cleo'].map(check));
    await until(() => heard() === '(' && waiting().length === 2, 'one speaks and two wait');

    writeFileSync(gate, '');
    await until(() => !filesUnder(path.join(cache, 'waiting')).length, 'no film waits');
    same(heard(), '()()()');
  }));
