// skills/onword/SKILL.md is what an author starts from, so its film passes what it teaches.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { examine } from '../../src/check/index.js';
import { ok, same } from '../support/assert.js';
import { load } from '../support/build.js';
import { command } from '../support/in-process.js';
import { expectNothingTooEarly } from '../support/problems.js';
import { withTempFolder } from '../support/temp-folder.js';

const text = readFileSync(new URL('../../skills/onword/SKILL.md', import.meta.url), 'utf8');

test('skill: its film has no problem and no remark, and nothing in it comes too early', () =>
  withTempFolder(async (folder) => {
    const file = path.join(folder, 'film.js');
    writeFileSync(file, /```js\n([\s\S]*?)```/.exec(text)[1]);
    const film = (await load(file)).build();
    const { problems, findings } = examine(film);
    same(
      problems.map((problem) => problem.what),
      [],
    );
    same(
      findings.map((finding) => finding.text),
      [],
    );
    expectNothingTooEarly(film);
  }));

test('skill: every command it names exists', async () => {
  const { out } = await command();
  const known = [...out.matchAll(/^ *onword (\w+)/gm)].map(([, name]) => name);
  const named = [...text.matchAll(/^\| `(?:onword )?(\w+)/gm)].map(([, name]) => name);
  const commands = named.filter((name) => known.includes(name));
  ok(commands.length >= 4, `only ${commands} are named`);
  const written = [...text.matchAll(/`onword (\w+)/g)].map(([, name]) => name);
  same(
    written.filter((name) => ![...known, 'setup'].includes(name)),
    [],
  );
});
