// What an author is told of many problems: one item a cause, the worst first.
import { test } from 'node:test';
import { add, box, link, row, say, show, text } from 'onword';
import { examine, twoSentences, verdict } from '../../src/check/index.js';
import { reportProblems } from '../../src/cli/report.js';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

const problemAt = (line, what) => ({ line, what, fix: 'x' });

const pastTheEdge = (name, t) => `box "${name}" reaches 40 px past the edge at ${t} s`;

const TOO_WIDE =
  'with box "c", which comes at 6.2 s, this picture is wider than the frame by 343 px, with all in it as small as it may be';

/** A finding of the pace, as pace-findings gives it. */
const findingAt = (
  line,
  kind,
  { t = line, text = `${kind} there`, refuses = true, split } = {},
) => ({
  kind,
  line,
  t,
  text,
  fix: 'mend it',
  refuses,
  at: [],
  split,
});

/** Two lines of a film file; the sentence on the second has three changes, a clause begins before the second of them. */
const SOURCE = `const x = 1;
  say\`It \${() => a.set({ sub: \`n \${x}\` })}creates the pod, and the scheduler \${() => go('}')}picks a node \${() => b()}for it.\`;`;

test('verdict: what is too large takes along what it pushes over the edge in its picture, and nothing of another', () => {
  const { problems } = verdict({
    pictures: [
      { t: 0, line: 3 },
      { t: 20, line: 9 },
    ],
    problems: [
      problemAt(5, pastTheEdge('a', '7.0')),
      problemAt(6, '"x" passes over "y" of box "a" at 8.0 s'),
      problemAt(4, TOO_WIDE),
      problemAt(9, pastTheEdge('b', '21.0')),
      problemAt(9, pastTheEdge('d', '22.0')),
    ],
  });

  same(
    problems.map(({ line, other }) => ({ line, other })),
    [
      { line: 4, other: 2 },
      { line: 9, other: 0 },
    ],
  );
  expectText(problems[1].what, /^box "b" reaches .*; so is box "d"$/);
});

test('verdict: what is wrong with one sentence is one item, with the repair of its steps; the worst comes first', () => {
  const split = { line: 8, word: 'and' };
  const { problems, remarks } = verdict({
    problems: [
      problemAt(2, 'box "a" is made and never shown'),
      problemAt(
        8,
        'the change at "and" begins 1.0 s before "one", sent is over (at "it" on line 8)',
      ),
      problemAt(3, 'box "b" is made and never shown'),
    ],
    findings: [
      findingAt(8, 'silence', { split }),
      findingAt(5, 'fast'),
      findingAt(8, 'stands', { refuses: false }),
      findingAt(6, 'back', { refuses: false }),
    ],
  });
  const [tooFast, sentence, neverShown] = problems;

  same([tooFast.line, tooFast.count], [5, 1]);
  same([sentence.line, sentence.count], [8, 2]);
  same([neverShown.line, neverShown.count], [2, 2]);
  same(problems.length, 3);
  same(sentence.split, split);
  expectText(sentence.what, /silence there/);
  same(neverShown.what, 'box "a" is made and never shown; so is box "b"');
  same(
    remarks.map((remark) => remark.kind),
    ['back'],
    'what is told above is not told again:',
  );
});

test('verdict: the same way that is too fast or too far at several lines is one item that names them', () => {
  const { problems } = verdict({
    problems: [],
    findings: [
      findingAt(3, 'fast', { text: '"x" goes 900 px in 0.7 s, 2,050 px a second' }),
      findingAt(5, 'fast', { text: '"x" goes 910 px in 0.7 s, 2,070 px a second' }),
      findingAt(7, 'silence', {
        text: 'nobody speaks for 3.2 s before "No": "loop" goes 870 px in 1.2 s at "you"',
      }),
      findingAt(9, 'silence', {
        text: 'nobody speaks for 2.2 s before "And": "loop" goes 870 px in 1.2 s at "so"',
      }),
      findingAt(11, 'silence', {
        text: 'nobody speaks for 2.1 s before "So": the step at "a" (line 11) lasts 2 s',
      }),
    ],
  });
  const [tooFast, tooFar, tooLong] = problems;

  same([tooFast.line, tooFast.count], [3, 2]);
  same([tooFar.line, tooFar.count], [7, 2]);
  same([tooLong.line, tooLong.count], [11, 1]);
  same(problems.length, 3);
  expectText(tooFast.what, /; the same on line 5$/);
  expectText(tooFar.what, /; the same on line 9$/);
});

test('verdict: a film that broke says so first', () => {
  const { problems } = verdict({
    broken: true,
    problems: [problemAt(4, TOO_WIDE), problemAt(9, '"col2" is not defined')],
  });

  expectText(problems[0].what, /^"col2" is not defined: the film file stopped here/);
});

test('verdict: two sentences are made of one where a clause begins, as text that stands once in the file', () => {
  const repair = twoSentences(SOURCE, { line: 2, word: 'picks' });

  same(repair, {
    old: `pod, and the scheduler \${() => go('}')}`,
    new: `pod. And the scheduler \${() => go('}')}`,
  });
  same(SOURCE.split(repair.old).length, 2, 'it stands there not once:');
});

test('verdict: where no clause begins, only the word is told at which to begin a new sentence', () => {
  same(twoSentences(SOURCE, { line: 2, word: 'for' }), null);
  same(twoSentences(SOURCE, { line: 1, word: 'for' }), null);

  const lines = [];
  const silence = findingAt(2, 'silence', { split: { line: 2, word: 'for' } });
  reportProblems({ problems: [], findings: [silence] }, SOURCE, {
    say: (line) => lines.push(line),
  });
  expectText(lines.join('\n'), /begin a new one at "for"/);
});

test('verdict: a layout that is never shown is told first, with all that is not in the picture for want of it', () => {
  const film = build(() => {
    const [shelf, sum, count] = [box('shelf'), text('sum'), box('count')];
    row(sum, count);
    show(shelf);
    say`One two ${() => sum.mark()}three four five.`;
    say`One two ${() => add(link(sum, shelf))}three four five.`;
  });
  const { problems } = verdict(examine(film));

  same(problems.length, 1);
  const [{ what, fix, other }] = problems;
  same(what, 'row is made and never shown, with text "sum", box "count" in it');
  expectText(fix, /^show\(row\)/);
  same(other, 2, 'what comes of it');
});
