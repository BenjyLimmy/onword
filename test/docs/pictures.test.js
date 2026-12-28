// README.md, docs/reference.md and the guide: each code block is its file, and each picture is newer than its film.
import { deepEqual, ok } from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { stampsOf } from '../../scripts/pictures/digest.js';
import { CODE, README, REFERENCE, textOf } from '../../scripts/pictures/documents.js';
import { filesOf, MEDIA, parts, ROOT, shots } from '../../scripts/pictures/sources.js';
import { examine } from '../../src/check/index.js';
import { reportProblems } from '../../src/cli/report.js';
import { load } from '../support/build.js';
import { withTempFolder } from '../support/temp-folder.js';

const REPAIR = 'node scripts/pictures.js';
const MOST_BYTES = 6_000_000;

const readme = readFileSync(README, 'utf8');
const reference = readFileSync(REFERENCE, 'utf8');
const guide = readFileSync(path.join(ROOT, 'skills/onword/SKILL.md'), 'utf8');
const stamps = JSON.parse(readFileSync(path.join(MEDIA, 'sources.json'), 'utf8'));
const pictures = readdirSync(MEDIA, { recursive: true })
  .filter((file) => file.endsWith('.webp'))
  .sort();

/** Code without what a formatter changes. */
const bare = (code) => code.replace(/[\s,;()"'`]/g, '');

const picturesIn = (text, folder) =>
  [...text.matchAll(/(?:src|srcset)="([^"]+\.webp)"/g)].map(([, file]) =>
    path.relative(MEDIA, path.join(ROOT, folder, file)),
  );

test('README: each code block is the file that it names', () => {
  const blocks = [...readme.matchAll(CODE)].map(([, , file, code]) => ({ file, code }));
  ok(blocks.length > 0);
  const old = blocks.filter(
    ({ file, code }) => code !== readFileSync(path.join(ROOT, file), 'utf8'),
  );
  deepEqual(
    old.map(({ file }) => file),
    [],
    REPAIR,
  );
});

test('README: every file that it links to is there, and every heading', () => {
  const links = [...readme.matchAll(/\]\(([^)]+)\)|(?:href|src|srcset)="([^"]+)"/g)]
    .map(([, inText, inTag]) => inText ?? inTag)
    .filter((link) => !link.startsWith('https://'));
  ok(links.length > 0);
  const isThere = (link) => {
    const [name, heading] = link.split('#');
    const file = path.join(ROOT, name);
    if (!existsSync(file)) return false;
    return !heading || readFileSync(file, 'utf8').includes(`\n### ${heading}\n`);
  };
  deepEqual(
    links.filter((link) => !isThere(link)),
    [],
  );
});

test('README: the problem that it shows is what `onword check` prints', () =>
  withTempFolder(async (folder) => {
    const film = readFileSync(path.join(ROOT, 'examples/message.js'), 'utf8');
    const late = film.replace(/(\$\{\(\) => wire\.send\(.*?\)\})(asks [^`]*)/, '$2$1');
    ok(late !== film);
    const file = path.join(folder, 'late.js');
    writeFileSync(file, late);
    const printed = [];
    const say = (text) => printed.push(text);
    reportProblems(examine((await load(file)).build()), late, { say });
    // Without a browser the letters have another width, so the seconds and the px differ a little.
    const wordsOf = (text) =>
      text
        .replace(/\d[\d.,]*/g, 'n')
        .trim()
        .split(/\s+/)
        .join(' ');
    ok(wordsOf(readme).includes(wordsOf(printed.join(' '))), printed.join('\n'));
  }));

test('reference: it shows every part with the example of today', () => {
  const sections = new Map(
    [...reference.matchAll(/^### (\w+)\n([\s\S]*?)<\/picture>/gm)].map(([, name, text]) => [
      name,
      /```js\n([\s\S]*?)```/.exec(text)[1],
    ]),
  );
  deepEqual([...sections.keys()].sort(), [...parts.keys()].sort(), REPAIR);
  const old = [...sections].filter(([name, code]) => bare(code) !== bare(parts.get(name).example));
  deepEqual(
    old.map(([name]) => name),
    [],
    REPAIR,
  );
});

test('reference: every part says of itself what `onword parts` says', () => {
  const sections = reference.split(/^### /m).slice(1);
  const old = sections.filter((section) => {
    const [name] = section.split('\n', 1);
    return !section.startsWith(`${name}\n\n${textOf(name)}\n\n\`\`\`js\n`);
  });
  deepEqual(
    old.map((section) => section.split('\n', 1)[0]),
    [],
    REPAIR,
  );
});

test('pictures: none is older than its source or the code that draws it, missing or left over', async () => {
  const today = await stampsOf(shots);
  const old = shots.filter(({ name }) => stamps[name] !== today.get(name));
  deepEqual(
    old.map(({ name }) => name),
    [],
    REPAIR,
  );
  deepEqual(pictures, shots.flatMap(filesOf).sort(), REPAIR);
});

test('pictures: every one is shown', () => {
  const shown = new Set([
    ...picturesIn(readme, '.'),
    ...picturesIn(reference, 'docs'),
    ...picturesIn(guide, 'skills/onword'),
  ]);
  deepEqual([...shown].sort(), pictures);
});

test('pictures: all of them together stay under 6 MB', () => {
  const bytes = pictures.reduce((sum, file) => sum + statSync(path.join(MEDIA, file)).size, 0);
  ok(bytes < MOST_BYTES, `${bytes} bytes`);
});
