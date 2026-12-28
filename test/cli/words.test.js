// words: what is said of a narration before anything is drawn.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { compareWords } from '../../src/cli/compare-words.js';
import { reportDifferences } from '../../src/cli/report-words.js';
import { ok, same } from '../support/assert.js';
import { command } from '../support/in-process.js';
import { cache } from '../support/own-cache.js';
import { expectText } from '../support/problems.js';

let files = 0;
/** What `words` prints about a markdown file with this in it. */
async function printedOf(source) {
  files += 1;
  const file = path.join(cache, `words ${files}.md`);
  writeFileSync(file, source);
  return command('words', file);
}

const HEAD = '| # | Voice | Sentence | Picture |\n|---|---|---|---|\n';
const LONG =
  'The worker takes the job from the queue and converts the film for every kind of phone and every kind of television there is.';

test('words: the parts of a table are its headings, each with its length, its card and its rests', async () => {
  const { code, out } = await printedOf(
    `# A film\n\n## Opening\n\n${HEAD}| 1 | narrator | One two three four. | a box |\n\n` +
      `## Part 1: What for?\n\n${HEAD}| 2 | learner | One two three four? | a box |\n| | | **\`think 8\`** | the same |\n\n` +
      '## Not a part\n\n| Voice | Sentence |\n|---|---|\n| narrator | This is written for later. |\n',
  );
  same(code, 0, out);
  const [total, first, second, ...more] = out.split('\n');
  expectText(total, /^about 0:1\d long, estimated: 2 sentences, 8 words$/);
  expectText(first, /^ {3}0:00 {2}Opening +0:02 +1 sentence$/);
  expectText(second, /^ {3}0:0[23] {2}Part 1: What for\? +0:1[345] +1 sentence$/);
  ok(!more.some((line) => /later/.test(line)), out);
});

test('words: what is too long, what the voice says wrong and what allows no exception is named by its row', async () => {
  const { out } = await printedOf(
    `${HEAD}| 1 | narrator | ${LONG} | |\n| 2 | narrator | S3 never forgets a file. | |\n| 3 | narrator | It is only a copy, and overall it is small. | |\n`,
  );
  expectText(out, /1 over 20 words: .*\n {2}row 1: The worker takes the job/);
  expectText(out, /1 beginning with a letter and a figure: .*\n {2}row 2: S3 never/);
  expectText(out, /\n {2}never +1 in row 2\n/);
  expectText(out, /\n {2}only +1 in row 3\n/);
  expectText(out, /\n {2}every +1 in row 1$/);
  expectText(out, /\n0 runs of three hard sentences/);
});

test('words: a file without such a table is refused with the form of one', async () => {
  const { code, out } = await printedOf('| a | b |\n|---|---|\n| 1 | 2 |\n');
  same(code, 2);
  expectText(out, /has no table of sentences: \| n \| voice \| sentence \|/);
});

const [NARRATOR, LEARNER] = ['narrator', 'learner'];
/** Rows of a table or of a film: each its voice and its sentence, numbered from `first`. */
const rowsFrom = (first, ...given) => given.map(([who, text], i) => ({ n: first + i, who, text }));

/** What is printed about the difference between a table and what a film says, the film from line 10 on. */
function differenceOf(table, said) {
  const printed = [];
  const [rows, film] = [rowsFrom(1, ...table), rowsFrom(10, ...said)];
  reportDifferences({ differences: compareWords(rows, film), table: rows, film }, (text) =>
    printed.push(text),
  );
  return printed;
}

const FIRST = [NARRATOR, 'The phone sends the film to the "store".'];
const SECOND = [LEARNER, 'Who tells the worker about it?'];
const THIRD = [NARRATOR, 'The store does, a second later.'];
const FOURTH = [NARRATOR, 'So nobody has to ask.'];

test('words --against: what is missing, what is more, other words and the other voice, each once', () => {
  same(
    differenceOf(
      [FIRST, SECOND, THIRD, FOURTH],
      [
        [NARRATOR, SECOND[1]],
        [NARRATOR, 'The store does, a minute later.'],
        [NARRATOR, 'Here is something else altogether.'],
        FOURTH,
      ],
    ),
    [
      '4 different: 4 sentences in the table, 4 in the film',
      '  row 1 is missing in the film, at the beginning: "The phone sends the film to the "store"."',
      '  row 2, line 10: the learner in the table, the narrator in the film: "Who tells the worker about it?"',
      '  row 3, line 11: other words',
      '      table  The store does, a second later.',
      '      film   The store does, a minute later.',
      '  line 12 is not in the table, behind row 3: "Here is something else altogether."',
    ],
  );
});

test('words --against: one form of a quotation mark is as good as another', () => {
  same(
    differenceOf([FIRST, FOURTH], [[NARRATOR, 'The phone sends the film to the “store”.'], FOURTH]),
    ['no difference, word for word and voice for voice: 2 sentences in the table, 2 in the film'],
  );
});

test('words --against: the table comes first, then a film', async () => {
  const { code, out } = await command('words', 'film.js', '--against', 'WORDS.md');
  same(code, 2);
  expectText(out, /the table comes first: words WORDS\.md --against film\.js/);
});
