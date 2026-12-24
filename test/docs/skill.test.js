// skills/onword/SKILL.md is what an author starts from: its films pass what it teaches, and what it names exists.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import * as onword from 'onword';
import { parts } from '../../scripts/pictures/sources.js';
import { examine } from '../../src/check/index.js';
import { ok, same } from '../support/assert.js';
import { load } from '../support/build.js';
import { exampleNames } from '../support/examples.js';
import { command } from '../support/in-process.js';
import { expectNothingTooEarly } from '../support/problems.js';
import { withTempFolder } from '../support/temp-folder.js';

const text = readFileSync(new URL('../../skills/onword/SKILL.md', import.meta.url), 'utf8');
const films = [...text.matchAll(/```js\n([\s\S]*?)```/g)].map(([, code]) => code);

/** The names in the first column of the table under a heading, or in its last. */
function namesInTable(heading, column) {
  const [, section] = text.split(`${heading}\n`);
  const rows = section.split('\n## ')[0].match(/^\| .*\|$/gm);
  const cells = rows.map((row) =>
    row
      .split(/(?<!\\)\|/)
      .slice(1, -1)
      .at(column),
  );
  return cells.flatMap((cell) => [...cell.matchAll(/`([\w-]+)`/g)].map(([, name]) => name));
}

test('skill: its films have no problem and no remark, and nothing in them comes too early', () =>
  withTempFolder(async (folder) => {
    ok(films.length >= 2, `there are ${films.length}`);
    for (const [i, code] of films.entries()) {
      const file = path.join(folder, `film-${i}.js`);
      writeFileSync(file, code);
      const film = (await load(file)).build();
      const { problems, findings, small } = examine(film);
      same(
        problems.map((problem) => problem.what),
        [],
      );
      same(
        [...findings, ...small].map((remark) => remark.text),
        [],
      );
      expectNothingTooEarly(film);
    }
  }));

test('skill: it leads to every pattern, and to no other', () => {
  same(namesInTable('## First the movement', -1).sort(), exampleNames('patterns').sort());
});

test('skill: it names every part that onword has, and no other', () => {
  const layouts = ['row', 'col', 'grid', 'over'];
  const named = namesInTable('## What there is', 0);
  same([...named, ...layouts].sort(), [...parts.keys()].sort());
  same(
    layouts.filter((name) => !text.includes(`\`${name}`)),
    [],
  );
  same(
    named.filter((name) => !(name in onword)),
    [],
  );
});

test('skill: every command and option it names exists', async () => {
  const { out } = await command('help');
  const known = [...out.matchAll(/^ *onword (\w+)/gm)].map(([, name]) => name);
  const written = [...text.matchAll(/`onword (\w+)/g)].map(([, name]) => name);
  same(
    ['check', 'look', 'make', 'parts', 'patterns'].filter((name) => !written.includes(name)),
    [],
  );
  same(
    written.filter((name) => !known.includes(name)),
    [],
  );
  const options = [...text.matchAll(/`[^`\n]*?(--[a-z]+)/g)].map(([, name]) => name);
  ok(options.length >= 5, `only ${options} are named`);
  same(
    options.filter((name) => !out.includes(name)),
    [],
  );
});
