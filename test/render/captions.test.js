// The captions: a sentence in at most two lines, and a long one cut where a reader pauses.
import { test } from 'node:test';
import { captions } from '../../src/render/captions.js';
import { ok, same } from '../support/assert.js';
import { exampleNames, loadExample } from '../support/examples.js';

const WORD_S = 0.4;
const MOST = 45;
/** Every letter is 1 wide, and 45 of them fill a line. */
const letters = { widthOf: (text) => text.length, most: MOST };

/** A line that begins at `start`: each word 0.4 s long, without a rest between two. */
const lineOf = (text, { start = 0, who = 'narrator' } = {}) => ({
  who,
  words: text.split(' ').map((word, i) => ({
    text: word,
    start: start + i * WORD_S,
    end: start + (i + 1) * WORD_S,
  })),
});
/** So many words that no rule knows, no two of them alike: "bak bek bik". */
const someWords = (count) =>
  [...'bdfgklmnprst']
    .flatMap((first) => [...'aeiou'].map((vowel) => `${first}${vowel}k`))
    .slice(0, count)
    .join(' ');
const captionsOf = (text, names) => captions([lineOf(text)], { ...letters, names });
const linesOf = (text, names) => captionsOf(text, names).map(({ lines }) => lines);

test('captions: a sentence that fits is one line, and every sentence begins a new caption', () => {
  same(linesOf('One is deleted. Two are left. No.'), [
    ['One is deleted.'],
    ['Two are left.'],
    ['No.'],
  ]);
});

test('captions: a second line begins at the comma, not where the first one is full', () => {
  same(linesOf('The controller counts them, and it knows how many you want.'), [
    ['The controller counts them,', 'and it knows how many you want.'],
  ]);
});

test('captions: a long sentence becomes two, cut at its comma', () => {
  const text =
    'After three in a row it is unhealthy: nothing new goes there, and by default its open connections are cut.';
  same(linesOf(text), [
    ['After three in a row it is unhealthy:', 'nothing new goes there,'],
    ['and by default its open connections are cut.'],
  ]);
});

test('captions: each begins with its first word and stays until the next one', () => {
  const text =
    'After three in a row it is unhealthy: nothing new goes there, and by default its open connections are cut.';
  const [first, second] = captionsOf(text);
  same(first.from, 0);
  ok(second.lines[0].startsWith('and by default'));
  same(second.from, 12 * WORD_S, 'the time of "and":');
  same(first.to, second.from);
});

test('captions: without a comma it is cut where the voice rests', () => {
  const beginOfSecond = (line) => captions([line], letters)[1].lines[0].slice(0, 3);
  const even = lineOf(someWords(34));
  same(beginOfSecond(even), even.words[17].text, 'without a rest, in the middle:');
  const rest = 14;
  const withRest = lineOf(someWords(34));
  for (const word of withRest.words.slice(rest)) {
    word.start += 0.3;
    word.end += 0.3;
  }
  same(beginOfSecond(withRest), withRest.words[rest].text, 'with one:');
});

test('captions: over a short silence one stays, before a long one it goes', () => {
  const after = (rest) =>
    captions([lineOf('One two.'), lineOf('Three four.', { start: 0.8 + rest })], letters);
  same(after(1.4)[0].to, 0.8 + 1.4);
  same(after(4)[0].to, 1.8);
  same(after(4)[1].to, 0.8 + 4 + 0.8 + 1, 'the last one:');
});

test('captions: each knows who speaks', () => {
  const lines = [lineOf('One two.'), lineOf('So who?', { start: 2, who: 'learner' })];
  same(
    captions(lines, letters).map(({ who }) => who),
    ['narrator', 'learner'],
  );
});

/** Whether these words, which stand in the text, are on one line. */
function expectTogether(text, words, names) {
  const lines = linesOf(text, names).flat();
  ok(lines.length > 1, `"${text}" is one line`);
  ok(
    lines.some((line) => line.includes(words)),
    `"${words}" is parted: ${lines.join(' / ')}`,
  );
}

test('captions: a number stays with its unit, wherever the line is full', () => {
  for (const number of ['500 megabytes', '3,200 requests', 'fifty-eight seconds', 'port 443'])
    for (let before = 4; before < 12; before++)
      expectTogether(`${someWords(before)} ${number} and some more words here.`, number);
});

test('captions: a name stays whole: capitals, a term, and what a thing in the film is called', () => {
  for (let before = 4; before < 12; before++) {
    const some = someWords(before);
    expectTogether(`${some} Argo Rollouts goes on with the others.`, 'Argo Rollouts');
    expectTogether(`${some} API server goes on with the others.`, 'API server');
    expectTogether(`${some} ingress controller goes on with others.`, 'ingress controller', [
      'Ingress controller',
    ]);
  }
  // said twice, so it is a term
  const text =
    'We ask the control plane. Then for a very long time the control plane marks the node.';
  expectTogether(text, 'the control plane marks');
});

test('captions: no line ends with a word that leans on the next one', () => {
  same(linesOf('The cluster has room for one more, but only on the smallest of the machines.'), [
    ['The cluster has room for one more,', 'but only on the smallest of the machines.'],
  ]);
  same(linesOf('It starts from rest and in every second it covers more road than before.'), [
    ['It starts from rest and in every second', 'it covers more road than before.'],
  ]);
});

const saidBy = (list) => list.flatMap(({ lines }) => lines).join(' ');

test('captions: in every example they say all words, in two lines at most, and no word stands alone', async () => {
  const names = exampleNames();
  ok(names.length > 40);
  for (const name of names) {
    const { lines } = (await loadExample(name)).build();
    const all = captions(lines, letters);
    same(saidBy(all), lines.flatMap(({ words }) => words.map(({ text }) => text)).join(' '));
    all.forEach(({ from, to, lines: own }, i) => {
      const where = `${name}: ${own.join(' / ')}`;
      ok(own.length <= 2 && own.every((line) => line.length <= MOST), where);
      ok(to > from && to <= (all[i + 1]?.from ?? Infinity), `${where}: from ${from} to ${to}`);
      const beginsSentence = !i || /[.?!]["')\]]*$/.test(all[i - 1].lines.at(-1));
      const isSentence = beginsSentence && /[.?!]["')\]]*$/.test(own.at(-1));
      const isAlone = (line) => !line.includes(' ');
      ok(!own.some(isAlone) || (own.length === 1 && isSentence), `a lone word in ${where}`);
    });
  }
});
