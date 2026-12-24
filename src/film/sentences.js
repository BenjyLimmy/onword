// The words of a line, its sentences, and where its cues fall.

import { REST } from '../time/index.js';

/**
 * Splits a tagged template into the spoken text and
 * the cues, each at the index of the word after it.
 */
export function parse(strings, values) {
  let raw = strings[0];
  const marks = [];
  values.forEach((v, i) => {
    if (typeof v === 'function') marks.push({ at: raw.length, fns: [v] });
    else raw += String(v);
    raw += strings[i + 1];
  });
  const words = [...raw.matchAll(/\S+/g)].map((m) => ({ text: m[0], end: m.index + m[0].length }));
  const cues = [];
  for (const { at, fns } of marks) {
    let word = words.findIndex((w) => w.end > at);
    if (word < 0) word = words.length;
    if (cues.at(-1)?.word === word) cues.at(-1).fns.push(...fns);
    else cues.push({ word, fns });
  }
  return { text: words.map((w) => w.text).join(' '), words: words.map((w) => w.text), cues };
}

export const endsSentence = (word) =>
  /[.?!]["')\]]*$/.test(word) && !/^(e\.g|i\.e|vs|mr|dr)\.$/i.test(word);

/** Whether a sentence goes on after a rest here: a comma, a colon, a semicolon. */
export const endsClause = (word) => /[,:;]["')\]]*$/.test(word);

/** For every word, the index of the last word of its sentence. */
export function sentences(words) {
  const last = new Array(words.length);
  let end = words.length - 1;
  for (let i = words.length - 1; i >= 0; i--) {
    if (endsSentence(words[i])) end = i;
    last[i] = end;
  }
  return last;
}

/** Seconds of silence after a word, whoever goes on. */
export function restAfter(word) {
  if (/\?["')\]]*$/.test(word)) return REST.question;
  return endsSentence(word) ? REST.sentence : 0;
}
