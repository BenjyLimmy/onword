// skills/explainer-video/rows.py: the rows that it writes are read by `onword words`, and whoever hears them or takes the exam sees no answer.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ok, same } from '../support/assert.js';
import { command } from '../support/in-process.js';
import { withTempFolder } from '../support/temp-folder.js';

const SCRIPT = fileURLToPath(new URL('../../skills/explainer-video/rows.py', import.meta.url));
const rows = (...words) => spawnSync('python3', [SCRIPT, ...words], { encoding: 'utf8' });
const skip = spawnSync('python3', ['--version']).status === 0 ? false : 'there is no python3';

const WORDS = `# A shop and its bills

The answer is row {answer}.

## Opening

n: The shop saves the order, and it sends a bill. || database: empty | mail: empty
@crash n: Now it stops between the two. || database: order 7
l: So who sends me the bill? || the question
think 4 || the question

## Part 1: What is written down?

@answer n: The bill is saved together with the order. || database: order 7, bill 7
pause 2 || the same database, still
`;
const EXAM = `# Exit test

1. The shop stops after it has sent the bill.
   What comes twice?
   *Best:* The bill, as rows {crash} to {=The bill is} say.
   *Next best:* Nothing.

2. When is no bill needed?
   *Best:* When everybody pays at once.
`;

const inFolder = (files, use) =>
  withTempFolder(async (folder) => {
    for (const [name, text] of Object.entries(files)) writeFileSync(path.join(folder, name), text);
    return use(folder);
  });

test('rows: onword reads every sentence and every rest that was written', { skip }, () =>
  inFolder({ 'words.txt': WORDS, 'exam.txt': EXAM }, async (folder) => {
    same(rows('write', folder).status, 0);
    const written = readFileSync(path.join(folder, 'WORDS.md'), 'utf8');
    ok(written.includes('The answer is row 4.'));
    ok(readFileSync(path.join(folder, 'EXAM.md'), 'utf8').includes('as rows 2 to 4 say'));

    const { code, out } = await command('words', path.join(folder, 'WORDS.md'));
    same(code ?? 0, 0);
    ok(/estimated: 4 sentences/.test(out), out);
    const lengthOf = async (text) => {
      writeFileSync(path.join(folder, 'other.md'), text);
      const [, minutes, seconds] = /about (\d+):(\d+)/.exec(
        (await command('words', path.join(folder, 'other.md'))).out,
      );
      return minutes * 60 + Number(seconds);
    };
    const withoutRests = written.replace(/^\| \| \|.*\n/gm, '');
    same((await lengthOf(written)) - (await lengthOf(withoutRests)), 6);
  }),
);

test('rows: a row with two sentences is named', { skip }, () =>
  inFolder({ 'words.txt': 'n: One comes. || a\nn: One comes. Two go. || b\n' }, (folder) => {
    const { status, stdout } = rows('write', folder);
    same(status, 0);
    ok(stdout.includes('more than one sentence: 2.'), stdout);
  }),
);

test('rows: a listener gets no further than the time to think', { skip }, () =>
  inFolder({ 'words.txt': WORDS }, (folder) => {
    rows('write', folder);
    const first = rows('hear', folder).stdout;
    ok(first.includes('2 narrator: Now it stops between the two.'));
    ok(first.includes('[database: empty | mail: empty]'));
    ok(!first.includes('saved together'));
    const second = rows('hear', folder, '2').stdout;
    ok(second.includes('4 narrator: The bill is saved together'));
    ok(second.includes('nobody speaks for 2 s\n       [the same database, still]'), second);
    ok(!second.includes('Now it stops'));
    ok(rows('hear', folder, '3').stdout.includes('There is no stretch 3'));
  }),
);

test('rows: the exam comes without its answers, or not at all', { skip }, () =>
  inFolder({ 'EXAM.md': EXAM }, (folder) => {
    const { stdout } = rows('exam', folder);
    same(stdout.trim().split('\n'), [
      '1. The shop stops after it has sent the bill.',
      '   What comes twice?',
      '2. When is no bill needed?',
    ]);
    writeFileSync(path.join(folder, 'EXAM.md'), EXAM.replaceAll('*Best:*', 'Answer:'));
    const { status, stdout: nothing, stderr } = rows('exam', folder);
    same([status, nothing], [1, '']);
    ok(stderr.includes('question 1 has no line'));
  }),
);

test('rows: a line that is nearly a row, and a name that no row has, are refused', { skip }, () =>
  inFolder({}, (folder) => {
    for (const [line, message] of [
      ['n: no picture', 'line 1: a row is'],
      ['think 8', 'line 1: a row is'],
      ['n: one || see {two}', 'no row is called {two}'],
      ['n: one || see {=two}', '0 sentences begin'],
    ]) {
      writeFileSync(path.join(folder, 'words.txt'), `${line}\n`);
      const { status, stderr } = rows('write', folder);
      same(status, 1);
      ok(stderr.includes(message), stderr);
    }
  }),
);
