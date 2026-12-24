// What `onword parts` shows of each part: its document and an example that can be taken as it is.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import * as onword from 'onword';
import { exampleFilm } from '../../src/cli/example-film.js';
import { HELP, MORE } from '../../src/cli/parts-help.js';
import { ok, same } from '../support/assert.js';
import { load, problemsOf } from '../support/build.js';
import { expectNothingTooEarly } from '../support/problems.js';
import { withTempFolder } from '../support/temp-folder.js';

/** What fits a terminal without scrolling. */
const LONGEST_DOC = 1500;

const parts = [
  ...Object.entries(onword)
    .filter(([, make]) => make.def?.doc)
    .map(([name, { def }]) => ({ ...def, name })),
  ...HELP,
];

for (const part of parts)
  test(`parts: the example of ${part.name} is a film without a problem, in which nothing comes too early`, () =>
    withTempFolder(async (folder) => {
      const file = path.join(folder, `${part.name}.js`);
      writeFileSync(file, exampleFilm(part, Object.keys(onword)));
      const film = (await load(file)).build();
      const problems = problemsOf(film);
      same(film.failed ? film.problems.map((problem) => problem.what) : problems, []);
      expectNothingTooEarly(film);
    }));

test('parts: an example has at most twelve lines, and a document fits a terminal', () => {
  for (const { name, doc, example } of parts) {
    const lines = example.split('\n').length;
    ok(lines <= 12, `the example of ${name} has ${lines} lines`);
    ok(doc.length <= LONGEST_DOC, `the document of ${name} has ${doc.length} letters`);
  }
});

test('parts icon: every name that is drawn stands there, the other words for it too', () => {
  const names = MORE.icon();
  ok(/^ {2}server \(.*backend.*\)$/m.test(names), names);
  ok(/\(.*container.*\)/.test(names), 'container');
});
