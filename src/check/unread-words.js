// Words that nobody can read, though the picture has them: they are there for a moment only, or stand for less than it takes to read them. At rest nothing of this is seen.
import { lineOf, short } from '../problems.js';
import { LOOK_S } from './looks.js';
import { passages } from './passed-through.js';
import { goneTooSoon } from './too-soon.js';
import { inSeconds } from './wording.js';
import { lookAt, wordsSeen } from './words-seen.js';

const FLASH_S = 0.45; // what is seen for less was never there to be read
const LEAST_S = 0.06; // what is there for a few frames only is not noticed
const FAINT = 0.4; // of its strength: nor is a flash that is paler
const FINE_S = 1 / 60;
const STILL_PX = 2; // what goes further is on its way, or the picture grows
const NEAR_S = 0.35; // so long before and after it, its words may be there in another text
const END_S = 2 * LOOK_S; // of the film: what is there then has not gone
/** Seconds to read words that are complete: to find them, and for each of them. */
const READING_S = { find: 0.15, word: 0.25 };
const SHORT_S = 0.09; // what lacks no more than that is long enough
const PALE = 1.5; // so many times as long, and they can be read though they are pale
const MOST = 0.7; // of the words of a text: who hears them, or sees them beside it, need not read it
const LONGEST = 48; // letters of a text that is named
const NAMED = 3; // texts in one remark

/** Its words, without the numbers, which count, and one for one thing as for several. */
const wordsOf = (text) =>
  (text.toLowerCase().match(/\p{L}[\p{L}\p{N}]*/gu) ?? []).map((word) => word.replace(/s$/, ''));
const countOf = (text) => text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
const squeezed = (text) => text.toLowerCase().replace(/\s+/g, '');

/** Whether most words of a text are among these. */
function areMostIn(words, text) {
  const own = wordsOf(text);
  return own.filter((word) => words.has(word)).length >= MOST * own.length;
}

/** Whether its words stand on the screen just before or just after it as well: only the way in which they are drawn came and went, or somebody writes them. */
const isThereAnyway = (film, { text, from, to }) =>
  [from - NEAR_S, to + NEAR_S].some((t) => {
    if (t < 0) return false;
    const texts = lookAt(film, t).words.map((word) => word.text);
    return (
      areMostIn(new Set(texts.flatMap(wordsOf)), text) ||
      texts.some((other) => squeezed(other).includes(squeezed(text)))
    );
  });

/** Every stretch in which a text of letters is on the screen, but for the end of the film, that passes the test. */
const stretches = (film, choose) =>
  wordsSeen(film).times.flatMap((all) =>
    /\p{L}{2}/u.test(all[0].text)
      ? choose(all).filter((one) => one.to < film.duration - END_S && !isThereAnyway(film, one))
      : [],
  );

/** The same frame by frame: how strong it gets, for how long, and whether it stands still. */
function closely(film, one) {
  const looks = [];
  for (let t = Math.max(0, one.from - LOOK_S); t <= one.to + LOOK_S; t += FINE_S) {
    const word = lookAt(film, t).words.find(({ name }) => name === one.name);
    if (word) looks.push(word);
  }
  const isStill = looks.every(({ x0, y0, size }, i) => {
    const was = looks[i - 1] ?? looks[i];
    return Math.hypot(x0 - was.x0, y0 - was.y0) < STILL_PX / 2 && size === was.size;
  });
  return {
    ...one,
    isStill,
    peak: Math.max(0, ...looks.map(({ alpha }) => alpha)),
    seconds: looks.length * FINE_S,
  };
}

const isFlash = ({ looks, way }) => looks * LOOK_S < FLASH_S && way < STILL_PX;

/** The line of the change with which it comes. */
const lineAt = (film, { node, from }) =>
  film.cues.findLast((cue) => cue.from <= from + 0.01)?.source ?? lineOf(node.site);

/** One entry for all texts of one line that come within a moment, the first ones first. */
function together(film, list) {
  const groups = [];
  for (const one of list.toSorted((a, b) => a.from - b.from)) {
    const line = lineAt(film, one);
    const last = groups.at(-1);
    if (last?.line === line && one.from - last.t < FLASH_S) last.all.push(one);
    else groups.push({ line, t: one.from, all: [one] });
  }
  return groups;
}

function namesOf(all) {
  const names = [...new Set(all.map(({ text }) => `"${short(text.trim(), LONGEST)}"`))];
  const more = names.length > NAMED ? ` and ${names.length - NAMED} more` : '';
  return { names: names.slice(0, NAMED).join(', ') + more, isOne: names.length === 1 };
}

/** Texts that come and go again at once. What passed-through.js tells of has its own remark. @returns {{ line, t, text, fix }[]} */
export function wordsThatFlash(film) {
  const told = passages(film);
  const isTold = ({ text, from }) =>
    told.some((one) => one.t <= from + LOOK_S && one.until >= from && one.words.has(text));
  const flashes = stretches(film, (all) => all.filter((one) => isFlash(one) && !isTold(one)))
    .map((one) => closely(film, one))
    .filter(({ isStill, peak, seconds }) => isStill && peak >= FAINT && seconds >= LEAST_S);
  return together(film, flashes).map(({ line, t, all }) => {
    const { names, isOne } = namesOf(all);
    const seconds = Math.max(...all.map((one) => one.seconds));
    return {
      line,
      t,
      text: `${names} ${isOne ? 'flashes' : 'flash'}: seen for ${inSeconds(seconds)}, and gone`,
      fix: `${isOne ? 'it is' : 'they are'} there only between two states: .jump() leaves out what lies between, and what covers words comes with them by .set(); if ${isOne ? 'it is' : 'they are'} to be read, let ${isOne ? 'it' : 'them'} stay`,
    };
  });
}

/** Whether it is told that it goes too soon with its picture. */
const isToldAnyway = (film, { text, to }) =>
  goneTooSoon(film).some(
    (one) => one.t < to && one.goes > to - 0.5 && one.texts.includes(text.trim()),
  );

const needOf = (text) => READING_S.find + READING_S.word * countOf(text);
const isRead = ({ text, read, looks }) =>
  read > needOf(text) - SHORT_S || looks * LOOK_S >= PALE * needOf(text);

/** New texts that stand for a shorter time than it takes to read them, unless the voice says them, or too-soon.js tells of them. @returns {{ line, t, text, fix }[]} */
export function wordsTooBrief(film) {
  const spoken = film.lines.flatMap(({ words }) => words);
  const isSaid = ({ text, from, to }) => {
    const near = spoken.filter((word) => word.end > from - 1 && word.start < to + 0.3);
    return areMostIn(new Set(near.flatMap((word) => wordsOf(word.text))), text);
  };
  const brief = stretches(film, (all) => {
    const known = all.findIndex(isRead); // who has read it once knows it again
    const fresh = known < 0 ? all : all.slice(0, known);
    return fresh.filter(
      (one) => one.looks * LOOK_S >= FLASH_S && !isSaid(one) && !isToldAnyway(film, one),
    );
  });
  return together(film, brief).map(({ line, t, all }) => {
    const { names, isOne } = namesOf(all);
    const [{ text, read }] = all.toSorted((a, b) => needOf(b.text) - needOf(a.text));
    const count = countOf(text);
    return {
      line,
      t,
      text: `${names} can be read for ${inSeconds(read)}, and ${count > 1 ? `${count} words need` : 'a word needs'} ${inSeconds(needOf(text))}`,
      fix: `let ${isOne ? 'it' : 'them'} come at an earlier word or stay into the next sentence, or write fewer words`,
    };
  });
}
