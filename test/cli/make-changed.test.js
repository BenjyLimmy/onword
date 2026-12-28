// make while the author goes on with the film: the mp4 is of one state of its files, and the author is told of a later one.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { filesUnder, onword } from '../support/command.js';
import { expectText } from '../support/problems.js';
import { withTempFolder } from '../support/temp-folder.js';

const FILM = `import { box, film, say, show } from 'onword';
import { sentences } from './kit.js';
export default film('A', {}, () => {
  for (let i = 0; i < sentences; i++) {
    show(box(\`store \${i}\`));
    say\`One two three four.\`;
  }
});
`;
const kitOf = (sentences) => `export const sentences = ${sentences};\n`;

/** Makes a film of one sentence whose kit.js says 3 of them from the end of this stage on. */
const makeWhileChanged = (stage) =>
  withTempFolder(async (cache) => {
    const [file, kit] = ['film.js', 'kit.js'].map((name) => path.join(cache, name));
    writeFileSync(file, FILM);
    writeFileSync(kit, kitOf(1));
    const env = { TEST_CHANGED: kit, TEST_CHANGED_AFTER: stage, TEST_CHANGED_TO: kitOf(3) };
    const made = await onword(['make', file], { cache, breaking: 'changes-film.js', env });
    const [record] = filesUnder(cache).filter((name) => name.endsWith('make.json'));
    ok(record, made.out);
    const { film } = JSON.parse(readFileSync(path.join(cache, record), 'utf8'));
    return { ...made, sentences: film.lines.length };
  });

test('make: a file that is changed while the film is drawn leaves the mp4 as it was, and the author is told when it was changed', async () => {
  const { code, sentences, lines, out } = await makeWhileChanged('check');
  same([code, sentences], [0, 1], out);
  expectText(
    lines.at(-1),
    /^kit\.js was changed at \d\d:\d\d, while the film was made: the mp4 shows it as it was before, so make it again$/,
  );
});

test('make: a film that is changed before it is drawn, also in a file beside it, is read again as a whole', async () => {
  const { code, sentences, lines, out } = await makeWhileChanged('film');
  same([code, sentences], [0, 3], out);
  same(lines.filter((line) => /^kit\.js was changed at \d\d:\d\d, before/.test(line)).length, 1);
  ok(!/while the film was made/.test(out), out);
});
