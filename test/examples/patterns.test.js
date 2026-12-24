// A pattern is short, says when to use it, and never talks over a still picture for long.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { problemsOf } from '../support/build.js';
import { exampleFile, exampleNames, loadExample } from '../support/examples.js';

const names = exampleNames('patterns');

test('patterns: there are at least twelve', () => {
  ok(names.length >= 12, `there are ${names.length}`);
});

for (const name of names)
  test(`patterns: ${name} says when to use it, has 10 to 65 lines and lasts 15 to 45 s`, async () => {
    const lines = readFileSync(exampleFile(`patterns/${name}`), 'utf8')
      .trimEnd()
      .split('\n');
    ok(/^\/\/ \S.{20,160}$/.test(lines[0]), 'the first line is a comment that says when to use it');
    ok(lines.length >= 10 && lines.length <= 65, `it has ${lines.length} lines`);

    const film = (await loadExample(`patterns/${name}`)).build();
    same(problemsOf(film), []);
    ok(film.duration >= 15 && film.duration <= 45, `it takes ${film.duration.toFixed(1)} s`);
  });
