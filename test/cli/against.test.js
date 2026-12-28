// words --against: a table of words held against the film that is made of it. It needs the browser.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { same } from '../support/assert.js';
import { command } from '../support/in-process.js';
import { cache } from '../support/own-cache.js';
import { expectText } from '../support/problems.js';

const TABLE = `| # | Voice | Sentence |
|---|---|---|
| 1 | narrator | The store has it. And it never forgets one. |
| 2 | learner | Who tells the worker about it? |
`;
const filmOf = (question) => `import { ask, box, film, say, show } from 'onword';
export default film('One', () => {
  show(box('store'));
  say\`The store has it. And it never forgets one.\`;
  ${question}\`Who tells the worker about it?\`;
});
`;

test('words --against: 0 for a film that says the table, 1 with the difference for one that does not', async () => {
  const [table, film] = ['words.md', 'film.js'].map((name) => path.join(cache, name));
  writeFileSync(table, TABLE);
  writeFileSync(film, filmOf('ask'));
  const good = await command('words', table, '--against', film);
  same(good.code, 0, good.out);
  expectText(good.out, /^no difference, .*: 3 sentences in the table, 3 in the film$/);
  writeFileSync(film, filmOf('say'));
  const bad = await command('words', table, '--against', film);
  same(bad.code, 1, bad.out);
  expectText(
    bad.out,
    /\n {2}row 2, line 5: the learner in the table, the narrator in the film: "Who/,
  );
});
