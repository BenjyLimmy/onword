// What can be said of a narration before there is a picture: how long it is, and which of its sentences are hard to hear, to speak or to keep true.
import { estimate, sentences } from '../film/index.js';
import { REST } from '../time/index.js';

const MOST_WORDS = 20; // in a sentence that is spoken; the film refuses more than 22
/** After a sentence with its picture: measured on two films of 13 minutes with the real voice. */
const REST_S = 0.95;
/** A sentence that takes so long to say, or has so many clauses, needs the whole attention. */
const HARD_S = 5;
const HARD_CLAUSES = 3;
const HARD_RUN = 3; // so many of them without a rest are too many
const RESTS_S = 1.9; // a silence that is longer is a rest for the listener
const ABSOLUTE = ['never', 'always', 'only', 'none', 'every', 'cannot', 'all'];

const wordsOf = (text) => text.split(/\s+/).filter(Boolean);
const isQuestion = (text) => /\?["')\]]*$/.test(text);

/** The sentences of a text, each with the place of its first word. @returns {{ text: string, from: number, to: number }[]} */
export function sentencesOf(words) {
  const ends = [...new Set(sentences(words))];
  return ends.map((to, i) => {
    const from = i ? ends[i - 1] + 1 : 0;
    return { text: words.slice(from, to + 1).join(' '), from, to };
  });
}

/** Seconds that a sentence takes with the rest behind it. */
export function secondsOf({ text, who }) {
  return estimate(wordsOf(text), who).duration + (isQuestion(text) ? REST.question : REST_S);
}

/** The sentences of a film as it is timed without a voice, by its line in the file. */
function rowsOfFilm({ lines, duration }) {
  const rows = lines.flatMap(({ who, line, words }) =>
    sentencesOf(words.map(({ text }) => text)).map(({ text, from, to }) => ({
      n: line,
      who,
      text,
      start: words[from].start,
      end: words[to].end,
    })),
  );
  return rows.map((row, i) => ({ ...row, rest: (rows[i + 1]?.start ?? duration) - row.end }));
}

/** The parts of a film, each with its sentences and as long as it is. */
export function partsOfFilm(film) {
  const rows = rowsOfFilm(film);
  const starts = film.chapters.length ? film.chapters : [{ t: 0, title: '' }];
  if (starts[0].t > rows[0]?.start) starts.unshift({ t: 0, title: 'before the first part' });
  return starts.map(({ t, title }, i) => {
    const until = starts[i + 1]?.t ?? film.duration;
    const own = rows.filter(({ start }) => start >= t && start < until);
    return { title, rows: own, seconds: until - t };
  });
}

function isHard({ text, who }) {
  if (isQuestion(text)) return false; // the one who asks gives a rest
  const clauses = (text.match(/[,:;](?=\s)/g) ?? []).length + 1;
  return clauses >= HARD_CLAUSES || estimate(wordsOf(text), who).duration >= HARD_S;
}

/** The stretches of hard sentences with no rest, no question and no easy sentence between them. */
function hardRuns(rows) {
  const runs = [[]];
  for (const row of rows) {
    if (isHard(row)) runs.at(-1).push(row);
    if (!isHard(row) || row.rest > RESTS_S) runs.push([]);
  }
  return runs.filter((run) => run.length >= HARD_RUN);
}

const has = (text, word) => new RegExp(`(?<![\\p{L}-])${word}(?![\\p{L}-])`, 'iu').test(text);

/**
 * @param {{ n: number, who: 'narrator' | 'learner', text: string, rest?: number }[]} rows a sentence each; n: how the author finds it; rest: seconds in which nobody speaks after it
 * @returns {{ words: number, long: object[], hard: object[][], refused: object[], absolute: { word: string, rows: object[] }[] }}
 */
export function judgeWords(rows) {
  return {
    words: rows.reduce((sum, { text }) => sum + wordsOf(text).length, 0),
    long: rows.filter(({ text }) => wordsOf(text).length > MOST_WORDS),
    hard: hardRuns(rows),
    refused: rows.filter(({ text }) => /^\W*[A-Z]\d/.test(text)),
    absolute: ABSOLUTE.map((word) => ({
      word,
      rows: rows.filter(({ text }) => has(text, word)),
    })).filter((found) => found.rows.length),
  };
}
