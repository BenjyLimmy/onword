// again: the lines of a film file as it is now, for a voice job that waited while the file was changed.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { run } from '../../src/system/index.js';
import { same } from '../support/assert.js';
import { settingsFor } from '../support/settings.js';
import { withTempFolder } from '../support/temp-folder.js';

const AGAIN = fileURLToPath(new URL('../../src/cli/again.js', import.meta.url));

/** Reads the lines of a film with this text. */
const readAgain = (text) =>
  withTempFolder(async (folder) => {
    const file = path.join(folder, 'film.js');
    const out = path.join(folder, 'lines.json');
    writeFileSync(file, text);
    const env = { ...process.env, ...settingsFor(folder) };
    const { code, err } = await run(process.execPath, [AGAIN, file, out], { env });
    return { code, err, lines: code ? null : JSON.parse(readFileSync(out, 'utf8')) };
  });

test('voice: the lines are read from the film file again, as the voice gets them', async () => {
  const { code, err, lines } = await readAgain(`import { box, film, say, show } from 'onword';
export default film('t', { terms: { web: 'webb' } }, () => {
  show(box('a'));
  say\`Now it is another line.\`;
});`);
  same(code, 0, err);
  same(lines, {
    terms: { web: 'webb' },
    lines: [{ who: 'narrator', text: 'Now it is another line.', line: 4 }],
  });
});

test('voice: a file that is broken when it is read again is told with its line', async () => {
  const { code, err } = await readAgain('\nexport default film(');
  same([code, /^line 2: /.test(err)], [1, true], err);
});
