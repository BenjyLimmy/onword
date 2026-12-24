// Where things are kept, and how much runs side by side.
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { Stop, sideBySide } from '../../src/system/index.js';
import { ok, same } from '../support/assert.js';
import { withEnv } from '../support/with-env.js';

const FOLDERS = pathToFileURL(path.resolve(import.meta.dirname, '../../src/system/folders.js'));
let loads = 0;

/** The folder for what is made, on a system and with these settings. */
async function cacheOn(platform, settings) {
  const real = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { ...real, value: platform });
  loads += 1;
  try {
    return await withEnv({ ONWORD_HOME: '', XDG_CACHE_HOME: '', ...settings }, async () => {
      const { CACHE } = await import(`${FOLDERS}?${loads}`);
      return CACHE;
    });
  } finally {
    Object.defineProperty(process, 'platform', real);
  }
}

test('system: what is made is kept where each system keeps such things', async () => {
  const home = os.homedir();
  same(await cacheOn('darwin'), path.join(home, 'Library/Caches/onword'));
  same(await cacheOn('linux'), path.join(home, '.cache/onword'));
  same(await cacheOn('linux', { XDG_CACHE_HOME: '/data/cache' }), '/data/cache/onword');
  same(await cacheOn('linux', { XDG_CACHE_HOME: 'relative' }), path.join(home, '.cache/onword'));
});

test('system: ONWORD_HOME puts it elsewhere, also when it is given from the folder one stands in', async () => {
  same(await cacheOn('darwin', { ONWORD_HOME: '/data/films' }), '/data/films');
  same(await cacheOn('linux', { ONWORD_HOME: 'films' }), path.resolve('films'));
});

test('system: ONWORD_WORKERS makes less run side by side, never more', async () => {
  const most = Math.min(4, os.availableParallelism());
  const atMostFour = (allowed) => withEnv({ ONWORD_WORKERS: allowed }, () => sideBySide(4));
  same(await atMostFour(''), most);
  same(await atMostFour('1'), 1);
  same(await atMostFour('99'), 4);
});

test('system: an ONWORD_WORKERS that is no number from 1 on is refused', async () => {
  for (const wrong of ['0', '-2', 'two', '1.5']) {
    const error = await withEnv({ ONWORD_WORKERS: wrong }, () => sideBySide(4)).catch((e) => e);
    ok(error instanceof Stop && error.message.includes(`"${wrong}"`), `${wrong}: ${error}`);
  }
});
