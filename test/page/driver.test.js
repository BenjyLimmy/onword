// The browser driver, and the browser that belongs to it.
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { driver } from '../../src/page/driver.js';
import { ok, same } from '../support/assert.js';

test('page: the revision of the browser is the one that playwright-core names, and it can be fetched by a program that is there', () => {
  const { chromium, revision, install } = driver();
  ok(/^\d+$/.test(revision), revision);
  same(typeof chromium.launchPersistentContext, 'function');
  const [program, [script, ...words]] = install('install');
  ok(existsSync(program) && existsSync(script), `${program} ${script}`);
  same(words, ['install', 'chromium-headless-shell']);
});
