// The sound of a film as a file that is made once.
import { readFileSync, rmSync } from 'node:fs';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { cache } from '../support/own-cache.js';

const { track } = await import('../../src/sound/index.js');

const film = { duration: 2, speech: [], sounds: [{ kind: 'tick', t: 0.5 }] };

test('track: the same film has the same file, which is made once', async () => {
  const first = await track(film);
  same(first.cached, false);
  ok(first.file.startsWith(cache), `it lies in ${first.file}`);
  const again = await track(structuredClone(film));
  same([again.cached, again.file, again.peak], [true, first.file, first.peak]);
});

test('track: a sound at another second makes another file', async () => {
  const first = await track(film);
  const later = await track({ ...film, sounds: [{ kind: 'tick', t: 0.6 }] });
  same(later.cached, false);
  ok(later.file !== first.file, 'the same file for another sound');
});

test('track: made again from nothing, it is the same byte for byte', async () => {
  const { file } = await track(film);
  const before = readFileSync(file);
  rmSync(file);
  const again = await track(film);
  same([again.cached, again.file], [false, file]);
  ok(readFileSync(file).equals(before), 'the bytes differ');
});
