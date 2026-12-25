// What a viewer would notice, found on the built film. Each check names a line of the film file and a repair.
import { unsayable } from '../film/index.js';
import { reportCrossings } from './crossings.js';
import { laidOnOthers } from './laid.js';
import { linesNotDrawn, linesRoundTheBack } from './lines.js';
import { checkMoment, reportWordsPastEdge } from './moment.js';
import { moments } from './moments.js';
import { namesNotSeen } from './names.js';
import { partsMadeTwice, partsNeverShown } from './needless-parts.js';
import { reportPassedWords } from './passing.js';
import { flowsToNobody, queuesTooLong } from './queues.js';
import { reportSmallWords } from './size.js';
import { judge } from './story-judge.js';
import { changesTooClose, runsCutShort, statesTooBrief } from './timing.js';

const SETTLED_S = 1.6; // after a new picture

/** Words that the voice cannot say, unless the film says itself how it has to. */
function wordsNobodyCanSay(film) {
  const terms = Object.keys(film.terms ?? {}).map((term) => term.toLowerCase());
  for (const { words, line } of film.lines) {
    for (const { text } of words) {
      if (terms.includes(text.replace(/^\W+|\W+$/g, '').toLowerCase())) continue;
      const wrong = unsayable(text);
      if (wrong) film.problem(...wrong, line, `unsayable ${text}`);
    }
  }
}

/** Looks at the film at every moment that shows something new. */
function checkMoments(film) {
  const settled = film.pictures.map((p) => ({ t: Math.min(p.t + SETTLED_S, film.duration) }));
  const words = { small: new Map(), past: new Map() };
  for (const { t } of [...moments(film), ...settled]) checkMoment(film, t, words);
  reportSmallWords(film, words.small);
  reportWordsPastEdge(film, words.past);
}

/** Adds what is wrong to the problems of the film. The order counts: some checks leave out what an earlier one has told. */
export function check(film) {
  if (film.broken) return film.problems;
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
