// What comes last in a picture and goes with it before anybody has taken it in: mostly the result, often a single number. unread-words.js knows how long a text takes to be read, not that this one has to be found first, and understood.
import { short } from '../problems.js';
import { hasLetters, itemsOf } from './drawn-items.js';
import { LOOK_S, looksInChange } from './looks.js';
import { oncePerFilm } from './once.js';
import { isSpoken, stemsSaid } from './said-numbers.js';
import { inSeconds } from './wording.js';

/** Seconds for words that are new and that nobody says: to see them and what they mean, and to read each. */
/** After its last thing has arrived a picture stands so long, or as long as the words take to read that nobody says. */
const NEED_S = { see: 1.4, first: 0.15, word: 0.25 };
const SHORT_S = 0.05; // what lacks no more than that is long enough
const LOOK_BACK_S = 8;
const EVERY = 2; // looks
const SEEN = 0.6; // of its strength
const NEAR_PX = 160; // so far a text may go and is still the same one
const STAYS_S = 0.7; // after the change of picture: what is there then has not gone
const TOGETHER_S = 0.3;
const ROW_PX = 4;
const SCALE = 3; // short texts of one size in one row or column that come together: the marks of an axis
const TAIL_S = 0.2; // from the end of a pause to the first word
const NAMED = 3; // texts in one remark
const LONGEST = 40; // letters of one

const CLOCK = /^\d{1,2}:\d\d(?::\d\d)?$/; // a clock that runs in the picture shows when it is, and no result
const countable = (text) => text.split(/\s+/).filter(hasLetters);

const textsAt = (film, t) =>
  film
    .seen(t)
    .filter(({ op, node }) => op && !node.def.carrier)
    .flatMap(itemsOf)
    .filter((item) => item.kind === 'text' && item.alpha >= SEEN && hasLetters(item.text))
    .map(({ text, size, x0, x1, y0 }) => ({ text: text.trim(), size, x0, x1, y0 }));

const isAmong = (texts, one) =>
  texts.some(
    (other) =>
      other.text === one.text && Math.hypot(other.x0 - one.x0, other.y0 - one.y0) < NEAR_PX,
  );

/** These texts, which are there when the picture goes, each with the moment `from` which it was. Those that were there for long are left out. */
function comeLate(film, texts, begins, goes) {
  const late = [];
  let open = texts;
  const looks = looksInChange(film);
  const first = Math.max(begins, goes - LOOK_BACK_S);
  for (let i = looks.findLastIndex((n) => n * LOOK_S < goes - LOOK_S); i >= 0; i -= EVERY) {
    const t = looks[i] * LOOK_S;
    if (t < first || !open.length) break;
    const there = textsAt(film, t);
    late.push(
      ...open.filter((one) => !isAmong(there, one)).map((one) => ({ ...one, from: t + LOOK_S })),
    );
    open = open.filter((one) => isAmong(there, one));
  }
  return late;
}

/** Whether it is one of the marks of an axis. */
const isOnScale = (all, one) =>
  ['x0', 'x1', 'y0'].some(
    (side) =>
      all.filter(
        (other) =>
          other.size === one.size &&
          Math.abs(other[side] - one[side]) < ROW_PX &&
          Math.abs(other.from - one.from) < TOGETHER_S &&
          countable(other.text).length < 3,
      ).length >= SCALE,
  );

/** How many words of a text nobody says, from the beginning of the line with which it comes until the picture goes. */
function unsaidIn(film, { text, from }, goes) {
  const begins = film.lines.findLast(({ start }) => start < from)?.start ?? 0;
  const said = stemsSaid(
    film.lines
      .flatMap(({ words }) => words)
      .filter(({ start }) => start >= begins && start < goes)
      .map((word) => word.text),
  );
  return countable(text).filter((word) => !isSpoken(said, word)).length;
}

/** Those that came last, as many as lack the most time together. @returns {{ all, stood, need, lacks } | null} */
const needOf = (count) => Math.max(NEED_S.see, NEED_S.first + NEED_S.word * count);

function worstOf(late, goes) {
  let worst = null;
  let count = 0;
  for (const [i, { from, unsaid }] of late.entries()) {
    count += unsaid;
    if (late[i + 1] && from - late[i + 1].from < TOGETHER_S) continue;
    const [stood, need] = [goes - from, needOf(count)];
    if (need - stood > (worst?.lacks ?? SHORT_S))
      worst = { all: late.slice(0, i + 1), stood, need, lacks: need - stood };
  }
  return worst;
}

/** What gives the picture the seconds that it lacks. A silence between two lines can be longer; where the picture changes while somebody speaks, only the words can. */
function moreTime(film, goes, { all, lacks }) {
  const earlier = `let ${all.length > 1 ? 'them' : 'it'} come earlier in its sentence`;
  const next = film.lines.findIndex(({ words }) => words[0].start > goes - 0.02);
  const before = film.lines[next - 1];
  if (!before || before.words.at(-1).end > goes + 0.02) {
    return `${earlier}, or say another sentence before the next picture`;
  }
  const silentFrom = Math.max(before.end, all[0].from);
  const seconds = film.lines[next].words[0].start - silentFrom - TAIL_S + lacks;
  return `${earlier}; only where that cannot be, write pause(${Math.ceil(seconds * 2) / 2}) before the next picture`;
}

const isPartCard = ({ root }) => root?.def.name === 'card' && !!root.def.scene;

function remarkOn(film, goes, worst) {
  const { all, stood, need, lacks } = worst;
  const [{ from }] = all;
  const names = [...new Set(all.map(({ text }) => `"${short(text, LONGEST)}"`))];
  const more = names.length > NAMED ? ` and ${names.length - NAMED} more` : '';
  const [comes, stands, needs] =
    names.length > 1 ? ['come', 'stand', 'need'] : ['comes', 'stands', 'needs'];
  return {
    line: film.cues.findLast((cue) => cue.from <= from + 0.01)?.source ?? 0,
    t: from,
    text: `${names.slice(0, NAMED).join(', ')}${more} ${comes} last and ${stands} for ${inSeconds(stood)} until the picture goes; ${needs} ${inSeconds(need)}`,
    fix: moreTime(film, goes, worst),
    weight: lacks,
    goes,
    texts: all.map(({ text }) => text),
  };
}

/** Of each picture that goes too soon: what came last. Not the card of a part, and not what the next picture has as well, or an earlier one had. @returns {{ line, t, text, fix, weight, goes, texts }[]} goes: when the picture goes */
export const goneTooSoon = oncePerFilm((film) => {
  const known = new Set();
  return film.pictures.flatMap((next, i) => {
    const picture = film.pictures[i - 1];
    if (!picture || !(next.t > 0) || isPartCard(picture)) return [];
    const goes = Math.min(next.t, next.cue?.from ?? next.t);
    const texts = textsAt(film, goes - 0.02);
    const later = textsAt(film, Math.min(next.t + STAYS_S, film.duration - 0.02));
    const isStaying = ({ text }) => later.some((other) => other.text === text);
    const all = comeLate(film, texts, picture.t, goes);
    const late = all
      .filter(
        (one) =>
          !isStaying(one) && !known.has(one.text) && !CLOCK.test(one.text) && !isOnScale(all, one),
      )
      .map((one) => ({ ...one, unsaid: unsaidIn(film, one, goes) }))
      .filter(({ unsaid }) => unsaid)
      .sort((a, b) => b.from - a.from);
    for (const { text } of texts) if (countable(text).length > 1) known.add(text);
    const worst = worstOf(late, goes);
    return worst ? [remarkOn(film, goes, worst)] : [];
  });
});
