// make compares pictures of the mp4 with the film. When one does not arrive it is asked for once more.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { filesUnder, onword, recordOf, SMALL_FILM } from '../support/command.js';
import { TEST_VOICE } from '../support/settings.js';
import { withTempFolder } from '../support/temp-folder.js';

const makeWithDeafServers = (count, cache, mp4) =>
  onword(['make', SMALL_FILM, '--out', mp4], {
    cache,
    breaking: 'deaf-server.js',
    env: { ONWORD_VOICE: TEST_VOICE, TEST_DEAF_SERVERS: String(count) },
  });

const makeWithShortPictures = (count, from, cache, mp4) =>
  onword(['make', SMALL_FILM, '--out', mp4], {
    cache,
    breaking: 'short-pictures.js',
    env: {
      ONWORD_VOICE: TEST_VOICE,
      TEST_SHORT_PICTURES: String(count),
      TEST_SHORT_FROM: from,
    },
  });

test('make: when the browser does not get a file it is tried once more, and a make that fails says that the old mp4 is still there', () =>
  withTempFolder(async (cache) => {
    const mp4 = path.join(cache, 'small.mp4');
    const once = await makeWithDeafServers(1, cache, mp4);
    same(once.code, 0, once.out);
    ok(/once more/.test(once.out), once.out);
    ok(!/is still the one made before/.test(once.out), once.out);
    ok(recordOf(cache).compared > 4, 'nothing was compared');

    const old = readFileSync(mp4);
    const twice = await makeWithDeafServers(2, cache, mp4);
    same(twice.code, 2, twice.out);
    ok(/Failed to fetch/.test(twice.out), twice.out);
    ok(twice.out.includes(`${mp4} is still the one made before, on 20`), twice.out);
    ok(readFileSync(mp4).equals(old), 'the old mp4 has changed');

    const other = path.join(cache, 'new.mp4');
    const withoutOld = await makeWithDeafServers(2, cache, other);
    same(withoutOld.code, 2, withoutOld.out);
    ok(!/is still the one/.test(withoutOld.out), withoutOld.out);
    ok(!existsSync(other), 'a file is there');
    same(filesUnder(path.join(cache, 'runs')), [], 'scratch left behind:');
  }));

test('make: a file that only the workers read and that does not load is told with its line', () =>
  withTempFolder(async (cache) => {
    const { code, out } = await onword(
      ['make', SMALL_FILM, '--out', path.join(cache, 'small.mp4')],
      {
        cache,
        breaking: 'broken-module.js',
        env: {
          ONWORD_VOICE: 'none',
          BROKEN_FILE: 'src/render/pixels.js',
          BROKEN_LINE: 'const x = = 1;',
        },
      },
    );
    same(code, 2, out);
    const told =
      "a draw worker did not start: line 1 of src/render/pixels.js: SyntaxError: Unexpected token '='";
    ok(out.includes(told), out);
  }));

test('make: a picture of the proof that comes out short is fetched once more; if it is short again the length is told', () =>
  withTempFolder(async (cache) => {
    const mp4 = path.join(cache, 'small.mp4');
    for (const from of ['server', 'ffmpeg']) {
      const once = await makeWithShortPictures(1, from, cache, mp4);
      same(once.code, 0, once.out);
      ok(recordOf(cache).compared > 4, 'nothing was compared');
    }
    const always = await makeWithShortPictures(99, 'ffmpeg', cache, mp4);
    same(always.code, 2, always.out);
    const told =
      /pictures from \d+\.\d\d s on 0 bytes came out of the mp4, twice, and not \d{7,}; ffmpeg ended with 0/;
    ok(told.test(always.out), always.out);
  }));
