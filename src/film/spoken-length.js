// How long a line takes to say, before there is a voice.

import { endsClause, endsSentence } from './sentences.js';

/**
 * Seconds, fitted on 884 lines in the two voices: before the first word, for each syllable and
 * word, and for the rests. A line is 8 % off on average; two takes of one line differ by 7 %.
 */
const PACE = {
  narrator: { before: 0.05, syllable: 0.145, word: 0.07, stop: 0.59, comma: 0.29, after: 0.23 },
  learner: { before: 0.05, syllable: 0.144, word: 0.045, stop: 0.69, comma: 0.43, after: 0.24 },
};

/** Syllables of zero to nineteen. */
const SMALL = [2, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 3, 1, 2, 2, 2, 2, 3, 2, 2];
const rest = (n) => (n ? ofNumber(n) : 0);
function ofNumber(n) {
  if (n < 20) return SMALL[n];
  if (n < 100) return (n >= 70 && n < 80 ? 3 : 2) + rest(n % 10);
  if (n >= 1e12) return String(n).length;
  const unit = [1e6, 1e3, 100].find((u) => n >= u); // each has two syllables
  return ofNumber(Math.floor(n / unit)) + 2 + rest(n % unit);
}

function ofDigits(written) {
  const [whole, decimals] = written.replace(/,/g, '').split('.');
  return ofNumber(Number(whole)) + (decimals ? decimals.length + 1 : 0);
}

/** An abbreviation is read letter by letter. */
const ofLetters = (word) =>
  [...word.replace(/s$/, '')].reduce((n, letter) => n + (letter === 'W' ? 3 : 1), 0);

function ofWord(word) {
  const groups = (word.match(/[aeiouy]+/g) ?? []).length;
  return Math.max(1, groups > 1 && endsSilent(word) ? groups - 1 : groups);
}

/** Whether the last e is not heard: base, bases, based; but table, boxes, waited. */
const endsSilent = (word) =>
  (/e$/.test(word) && !/(le|ee|ye)$/.test(word)) ||
  (/es$/.test(word) && !/(s|x|z|ch|sh|c|g|i)es$/.test(word)) ||
  (/ed$/.test(word) && !/[td]ed$/.test(word));

/** Syllables of a written word: 3,200 and API count as they are said. */
function syllables(word) {
  const pieces = word.replace(/['’]/g, '').match(/\d[\d,]*(\.\d+)?|\p{L}+/gu) ?? [];
  return pieces.reduce((n, piece) => n + ofPiece(piece), 0);
}

function ofPiece(piece) {
  if (/\d/.test(piece)) return ofDigits(piece);
  if (piece.length === 1) return 1;
  return /^[A-Z]{2,6}s?$/.test(piece) ? ofLetters(piece) : ofWord(piece.toLowerCase());
}

/** @returns {{ words: [number, number][], duration: number }} seconds from the start of the line */
export function estimate(words, who) {
  const pace = PACE[who];
  const restAfter = (word, i) => {
    if (i === words.length - 1) return pace.after;
    if (endsSentence(word)) return pace.stop;
    return endsClause(word) ? pace.comma : 0;
  };
  let t = pace.before;
  const times = words.map((word, i) => {
    const from = t;
    const to = t + syllables(word) * pace.syllable + pace.word;
    t = to + restAfter(word, i);
    return [from, to];
  });
  return { words: times, duration: t };
}
