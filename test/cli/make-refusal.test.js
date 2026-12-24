// make refuses a film before anything is spoken or drawn, and says where the mistake is.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { filesUnder, onword, SMALL_FILM } from '../support/command.js';
import { TEST_VOICE } from '../support/settings.js';
import { withTempFolder } from '../support/temp-folder.js';

const videosUnder = (folder) => filesUnder(folder).filter((file) => /\.(mp4|m4a)$/.test(file));

test('make: a problem in the film stops it before anything is spoken, with its line, and leaves no file', () =>
  withTempFolder(async (cache) => {
    const file = path.join(cache, 'broken.js');
    const withMistake = readFileSync(SMALL_FILM, 'utf8').replace(
      '.at(2).empty()',
      '.at(9).empty()',
    );
    writeFileSync(file, withMistake);
    const { code, out } = await onword(['make', file, '--voice', TEST_VOICE], { cache });
    same(code, 1, out);
    ok(/line 7\b/.test(out) && /mend:/.test(out), out);
    ok(!/^voice /m.test(out), out);
    same(videosUnder(cache), []);
  }));

test('make: a file that is no JavaScript is refused with the line where it breaks', () =>
  withTempFolder(async (cache) => {
    const file = path.join(cache, 'broken.js');
    writeFileSync(file, '\nexport default film(');
    const { code, out } = await onword(['make', file], { cache });
    same(code, 1, out);
    ok(/line 2\b/.test(out), out);
  }));

test('make: a film in which nobody speaks is refused', () =>
  withTempFolder(async (cache) => {
    const file = path.join(cache, 'silent.js');
    const film = `import { box, film, show } from 'onword';
export default film('Silent', {}, () => show(box('a')));`;
    writeFileSync(file, film);
    const { code, out } = await onword(['make', file], { cache });
    same([code, /nobody says anything in this film/.test(out)], [1, true], out);
  }));
