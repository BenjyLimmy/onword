// What a viewer would notice, found on the built film. Each check names a line of the film file and a repair.
import { unsayable } from '../film/index.js';
import { reportCrossings } from './crossings.js';
import { drawEach } from './drawable.js';
import { laidOnOthers } from './laid.js';
import { linesNotDrawn, linesRoundTheBack } from './lines.js';
import { checkMoment, reportWordsPastEdge } from './moment.js';
import { lookedAt } from './moments.js';
import { namesNotSeen } from './names.js';
import { partsMadeTwice, partsNeverShown } from './needless-parts.js';
import { reportPassedWords } from './passing.js';
import { flowsToNobody, queuesTooLong } from './queues.js';
import { reportSmallWords } from './size.js';
import { judge } from './story-judge.js';
import { changesTooClose, runsCutShort, statesTooBrief } from './timing.js';

const bare = (word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || word;

/** Whether the film says how word i of a line is said: by itself, or together with those beside it. */
function hasTerm(words, i, terms) {
  return terms.some((term) => {
    const from = Math.max(0, i - term.length + 1);
    for (let first = from; first <= i; first++) {
      if (term.every((word, k) => words[first + k] === word)) return true;
    }
    return false;
  });
}

/** Words that the voice cannot say, unless the film says itself how it has to. */
function wordsNobodyCanSay(film) {
  // the voice leaves a sign out, unless a term has it together with the words beside it
  const terms = Object.keys(film.terms ?? {})
    .map((term) => term.toLowerCase().split(/\s+/))
    .filter((term) => term.length > 1 || /[\p{L}\p{N}]/u.test(term[0]));
  for (const { words, line } of film.lines) {
    const small = words.map(({ text }) => bare(text).toLowerCase());
    for (const [i, { text }] of words.entries()) {
      if (hasTerm(small, i, terms)) continue;
      const wrong = unsayable(text);
      if (wrong) film.problem(...wrong, line, `unsayable ${text}`);
    }
  }
}

/** Looks at the film at every moment that shows something new. */
function checkMoments(film) {
  const words = { small: new Map(), past: new Map() };
  for (const t of lookedAt(film)) checkMoment(film, t, words);
  reportSmallWords(film, words.small);
  reportWordsPastEdge(film, words.past);
}

/** Adds what is wrong to the problems of the film. The order counts: some checks leave out what an earlier one has told. */
export function check(film) {
  if (film.broken) return film.problems;
  drawEach(film);
  judge(film);
  namesNotSeen(film);
  partsMadeTwice(film);
  changesTooClose(film);
  wordsNobodyCanSay(film);
  partsNeverShown(film);
  runsCutShort(film);
  statesTooBrief(film);
  linesNotDrawn(film);
  linesRoundTheBack(film);
  queuesTooLong(film);
  flowsToNobody(film);
  laidOnOthers(film);
  checkMoments(film);
  reportPassedWords(film);
  reportCrossings(film);
  film.problems.sort((a, b) => a.line - b.line);
  return film.problems;
}
