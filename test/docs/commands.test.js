// The documents name only files, commands, options and settings that exist, and one size for one thing.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { command } from '../support/in-process.js';

const { ROOT } = await import('../../src/system/index.js');
const { SIZE } = await import('../../src/voice/index.js');

const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
const pages = [
  'README.md',
  'CONTRIBUTING.md',
  ...readdirSync(path.join(ROOT, 'docs'))
    .filter((file) => file.endsWith('.md'))
    .map((file) => path.join('docs', file)),
  ...readdirSync(path.join(ROOT, 'skills'), { recursive: true })
    .filter((file) => file.endsWith('.md'))
    .map((file) => path.join('skills', file)),
].map((file) => ({ file, text: read(file) }));

const unique = (list) => [...new Set(list)].sort();
/** What a pattern finds in every page, as [file, its first group, all of it]. */
const found = (pattern) =>
  pages.flatMap(({ file, text }) =>
    [...text.matchAll(pattern)].map(([all, one]) => [file, one, all]),
  );

const isMissing = ([, name]) => !existsSync(path.join(ROOT, name));

test('documents: every file and folder that they name exists', () => {
  // A path starts at the root of the repository. A film that a reader makes is not there yet.
  const start = '(?:src|test|docs|examples|scripts|bin|assets|skills|\\.github)/';
  const named = found(new RegExp(`(?<![\\w./-])(${start}[\\w./-]*\\w/?)`, 'g'));
  ok(named.length > 40, `only ${named.length} paths were found`);
  same(
    named.filter((one) => !one[1].endsWith('.mp4') && isMissing(one)),
    [],
  );

  const links = found(/\]\((?!https?:|#)([^)#\s]+)/g).map(([file, link]) => [
    file,
    path.join(path.dirname(file), link),
  ]);
  ok(links.length > 15, `only ${links.length} links were found`);
  same(links.filter(isMissing), []);

  // The page on the architecture names the folders of src/ without `src/`.
  const folders = found(/`((?:\w+\/)+)`/g).filter(([file]) => file.endsWith('architecture.md'));
  ok(folders.length > 15, `only ${folders.length} folders were found`);
  same(
    folders.filter((one) => isMissing(one) && isMissing([one[0], path.join('src', one[1])])),
    [],
  );
});

test('documents: every command that they name exists, and the README names each', async () => {
  const { out } = await command('help');
  const known = unique([...out.matchAll(/^ *onword (\w+)/gm)].map(([, name]) => name));
  const code = /^```[a-z]*\n[\s\S]*?^```|`[^`\n]+`/gm;
  const named = found(code).flatMap(([file, , some]) =>
    [...some.matchAll(/(?:^|`|&& |bin\/)onword(?:\.js)? ([a-z]+)/gm)].map(([, name]) => [
      file,
      name,
    ]),
  );
  ok(named.length > 20);
  same(
    named.filter(([, name]) => !known.includes(name)),
    [],
  );
  const inReadme = found(/^\| `onword (\w+)/gm).filter(([file]) => file === 'README.md');
  same(
    known.filter((name) => !inReadme.some(([, told]) => told === name)),
    [],
  );
});

test('documents: every script of npm that they name exists', () => {
  const { scripts } = JSON.parse(read('package.json'));
  const named = found(/npm (?:run )?(lint|test[:\w]*)/g);
  ok(named.length > 3);
  same(
    named.filter(([, name]) => !scripts[name]),
    [],
  );
});

test('documents: the settings are those that the code reads, and the README holds them all', () => {
  const code = ['src', 'bin'].flatMap((folder) =>
    readdirSync(path.join(ROOT, folder), { recursive: true })
      .filter((file) => file.endsWith('.js'))
      .map((file) => read(path.join(folder, file))),
  );
  const isRead = unique(code.flatMap((text) => text.match(/\bONWORD_[A-Z]+/g) ?? []));
  const told = unique(read('README.md').match(/\bONWORD_[A-Z]+/g));
  same(told, isRead);
  same(
    found(/\b(ONWORD_[A-Z]+)/g).filter(([, name]) => !isRead.includes(name)),
    [],
  );
});

test('documents: the size of the models is the one that setup tells', () => {
  const sizes = found(/([\d.]+ GB) of (?:speech )?models/g).map(([, size]) => size);
  same(unique(sizes), [SIZE]);
});
