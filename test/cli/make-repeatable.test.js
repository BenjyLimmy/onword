// The same film gives the same file, whenever and wherever it is made.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { filesUnder, onword, recordOf, SMALL_FILM } from '../support/command.js';
import { TEST_VOICE } from '../support/settings.js';
import { withTempFolder } from '../support/temp-folder.js';

test('make: two runs from empty caches give the same frames, the same sound and the same file; a third draws nothing', () =>
  withTempFolder(async (folder) => {
    const caches = [path.join(folder, 'first'), path.join(folder, 'second')];
    const mp4Of = (cache) => path.join(`${cache}.mp4`);
    const make = (cache) =>
      onword(['make', SMALL_FILM, '--out', mp4Of(cache), '--voice', TEST_VOICE], { cache });
    const runs = await Promise.all(caches.map(make)); // side by side: they must not get in each other's way
    for (const { code, out } of runs) same(code, 0, out);

    const [first, second] = caches;
    same(recordOf(first).hashes, recordOf(second).hashes, 'frames:');
    const soundOf = (cache) => {
      const sounds = path.join(cache, 'sound');
      return readFileSync(path.join(sounds, filesUnder(sounds)[0]));
    };
    ok(soundOf(first).equals(soundOf(second)), 'the sound differs');
    ok(readFileSync(mp4Of(first)).equals(readFileSync(mp4Of(second))), 'the mp4 differs');

    const { compared, worst } = recordOf(first);
    ok(compared > 4, `only ${compared} pictures of the mp4 were compared with the film`);
    ok(worst > 40, `the picture least like its frame has ${worst} dB`);
    same(filesUnder(path.join(first, 'runs')), [], 'scratch left behind:');

    const again = await make(first);
    same(again.code, 0, again.out);
    same(recordOf(first).drawn, 0, 'frames drawn again:');
  }));
