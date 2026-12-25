// README.md, docs/reference.md and the guide: each code block is its file, and each picture is newer than its film.
import { deepEqual, ok } from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { CODE, README, REFERENCE, textOf } from '../../scripts/pictures/documents.js';
import { SNIPPETS } from '../../scripts/pictures/shots.js';
import { filesOf, MEDIA, parts, ROOT, shots, stamp } from '../../scripts/pictures/sources.js';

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
  deepEqual(
    blocks.map(({ file }) => path.basename(file, '.js')).sort(),
    ['message', ...Object.keys(SNIPPETS)].sort(),
  );
  const old = blocks.filter(
    ({ file, code }) => code !== readFileSync(path.join(ROOT, file), 'utf8'),
  );
  deepEqual(
    old.map(({ file }) => file),
    [],
    REPAIR,
  );
});

test('README: every file that it links to is there', () => {
  const links = [...readme.matchAll(/\]\(([^)]+)\)|(?:href|src|srcset)="([^"]+)"/g)]
    .map(([, inText, inTag]) => inText ?? inTag)
    .filter((link) => !link.startsWith('https://'));
  ok(links.length > 0);
  deepEqual(
    links.filter((link) => !existsSync(path.join(ROOT, link))),
    [],
  );
});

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

test('pictures: none is older than its source, missing or left over', () => {
  const old = shots.filter((shot) => stamps[shot.name] !== stamp(shot));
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
