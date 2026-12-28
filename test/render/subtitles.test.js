// The subtitles: one for each sentence, there while it is spoken.
import { test } from 'node:test';
import { subtitles } from '../../src/render/subtitles.js';
import { near, same } from '../support/assert.js';

const WORD_S = 0.4;

/** A line that begins at `start`, each word 0.4 s long. */
const lineOf = (text, start = 0, who = 'narrator') => ({
  who,
  words: text.split(' ').map((word, i) => ({
    text: word,
    start: start + i * WORD_S,
    end: start + (i + 1) * WORD_S,
  })),
});
const textsOf = (lines) => subtitles(lines).map(({ text }) => text);

test('subtitles: one for each sentence, also when a quote or a bracket closes after its stop', () => {
  same(textsOf([lineOf('It said "stop." Then (it went on!) So what? Nothing')]), [
    'It said "stop."',
    'Then (it went on!)',
    'So what?',
    'Nothing',
  ]);
});

test('subtitles: a stop inside a word ends no sentence', () => {
  same(textsOf([lineOf('Version 1.2 is in values.yaml today.')]), [
    'Version 1.2 is in values.yaml today.',
  ]);
});

test('subtitles: two lines are never one subtitle', () => {
  same(textsOf([lineOf('And then'), lineOf('it ends.', 5)]), ['And then', 'it ends.']);
});

test('subtitles: one stays a little longer than its last word', () => {
  const [only] = subtitles([lineOf('One two.', 3)]);
  same(only.from, 3);
  near(only.to - (3 + 2 * WORD_S), 0.25, 1e-9);
});

test('subtitles: one is gone before the next one comes', () => {
  const [first, second] = subtitles([lineOf('One two. Three four.')]);
  near(second.from - first.to, 0.02, 1e-9);
});

test('subtitles: where two speak, each sentence of the learner has a dash, and with one speaker none has', () => {
  const [told, asked] = [lineOf('It stops.'), lineOf('Why? And when?', 5, 'learner')];
  same(textsOf([told, asked, lineOf('At noon.', 9)]), [
    'It stops.',
    '– Why?',
    '– And when?',
    'At noon.',
  ]);
  same(textsOf([asked]), ['Why?', 'And when?']);
  same(textsOf([told]), ['It stops.']);
});
