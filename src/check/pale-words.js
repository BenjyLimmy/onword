// Words that lie on other words while one text gives way to another: neither can be read there. At rest nothing shows it.
import { lineOf, short } from '../problems.js';
import { LOOK_S } from './looks.js';
import { isLaid } from './where.js';
import { inSeconds } from './wording.js';
import { lookAt, wordsSeen } from './words-seen.js';

const LEAST_LOOKS = 3; // what is over sooner is not seen
const MOST_S = 1; // what lies so for longer is there at rest, where the checks of a moment look
const AFTER_S = 0.3; // by then the one that went is gone
const NEAR = 0.6; // of the size of the letters

/** Whether the shorter text stands exactly where the longer one has the same words: it is written over them in another colour. */
function isSameWord(a, b) {
  const [long, brief] = a.text.length > b.text.length ? [a, b] : [b, a];
  const at = long.text.indexOf(brief.text.trim());
  if (at < 0) return false;
  const x = long.x0 + ((long.x1 - long.x0) * at) / long.text.length;
  return Math.abs(brief.x0 - x) < NEAR * brief.size && Math.abs(brief.y1 - long.y1) < 2;
}

/** Whether a check of a moment has refused the film for these two already. */
const isTold = (film, { a, b }) =>
  film.problems.some(({ key }) =>
    [`texts ${a.text} ${b.text}|`, `texts ${b.text} ${a.text}|`].some((start) =>
      String(key).startsWith(start),
    ),
  );

/** The two in the order in which they go: first the one that does not stand there any more soon after. */
function inTurn(film, { a, b, to }) {
  const after = lookAt(film, to + AFTER_S).words;
  const stays = ({ name, x0, y0 }) =>
    after.some(
      (one) => one.name === name && Math.hypot(one.x0 - x0, one.y0 - y0) < NEAR * one.size,
    );
  return stays(a) && !stays(b) ? [b, a] : [a, b];
}

/** Of several at one word the first is named. @returns {{ line, t, text, fix }[]} */
export function wordsInTurn(film) {
  const told = new Map();
  const pairs = wordsSeen(film).pairs.filter(
    (pair) =>
      pair.looks >= LEAST_LOOKS &&
      pair.to - pair.from < MOST_S &&
      !isSameWord(pair.a, pair.b) &&
      ![pair.a, pair.b].some(({ node }) => isLaid(node, pair.from)) &&
      !isTold(film, pair),
  );
  for (const pair of pairs.sort((a, b) => a.from - b.from)) {
    const [old, fresh] = inTurn(film, pair);
    const line =
      film.cues.findLast((cue) => cue.from <= pair.from + 0.01)?.source ?? lineOf(fresh.node.site);
    if (told.has(line)) continue;
    told.set(line, {
      line,
      t: pair.from,
      text: `"${short(old.text)}" goes while "${short(fresh.text)}" comes in the same place: for ${inSeconds(pair.looks * LOOK_S)} they lie on each other, and neither can be read`,
      fix: 'let the first go at an earlier word, or keep one text and change its words',
    });
  }
  return [...told.values()];
}
