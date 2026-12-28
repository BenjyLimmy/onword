// A line of speech: when each of its words is said,
// and which of its sentences wait for the picture.

import { lineOfSentence, site } from '../problems.js';
import { clamp, LAST, REST, SILENT, STAND } from '../time/index.js';
import { endsClause, parse, restAfter, sentences } from './sentences.js';
import { estimate } from './spoken-length.js';

const FPS = 60;
const FIRST_LINE_S = 0.5;
const MOST_WORDS = 22; // in a sentence
/** How long at most nobody speaks so that new words on the screen can be read. */
export const MOST_READING_S = 1.7;
/** Of a line, after its last word. */
const TAIL_S = 0.2;
/**
 * How long at most a sentence waits for the picture; and a
 * clause, on top of the rest that the voice makes there.
 */
const MOST_WAIT_S = 6;
const MOST_CLAUSE_WAIT_S = 0.6;
/**
 * Up to so many words and seconds into its sentence
 * a new picture belongs to the silence before that.
 */
const OPENING_WORDS = 4;
const OPENING_S = 1.3;
/**
 * Between two words so far apart the voice is really
 * silent: at every end of a sentence, at few commas.
 */
const BREATH_S = 0.3;
/** Of a silence, before a picture changes in it. */
const BEFORE_PICTURE_S = 0.25;
/**
 * Seconds that a new picture stands before its sentence begins;
 * `quiet`: those it took. The check allows no longer silence.
 */
const standsFor = (quiet) =>
  clamp(SILENT.estimated + SILENT.picture - BEFORE_PICTURE_S - quiet, 0.3, REST.picture);

/** What follows a change in length is the same pictures, only later. */
const onNextFrame = (t) => Math.ceil(t * FPS - 1e-6) / FPS;

export const narration = {
  line(who, strings, values, quick = false) {
    const at = site();
    const { text, words, cues } = parse(strings, values);
    if (!words.length) {
      this.problem(
        'a line with nothing to say',
        'put the change into the line it belongs to, or between two lines without say',
        at,
      );
      return;
    }
    const spoken = this.times?.(who, text, this.lines.length, words) ?? estimate(words, who);
    if (spoken.words.length !== words.length) {
      this.problem(
        `the voice has ${spoken.words.length} words for a line of ${words.length}`,
        'make the voice of this line again',
        at,
      );
      return;
    }
    const lastWords = sentences(words);
    checkLength(this, words, lastWords, at);
    const firstWord = spoken.words[0][0];
    const start = startOfLine(this, who, firstWord);
    const line = {
      index: this.lines.length,
      who,
      text,
      words: spoken.words.map(([from, to], i) => ({
        text: words[i],
        start: start + from,
        end: start + to,
      })),
      start,
      unpaused: startWithoutPause(this, who, firstWord),
      end: start + spoken.duration,
      line: lineOfSentence(at),
      cues: [],
      rests: [],
      quick,
    };
    const speech = { line, words, lastWords, cues, spoken: spoken.words };
    restAfterSentences(speech);
    this.lines.push(line);
    this.still = false;
    this.speaking = line;
    cues.forEach(({ fns }, i) => {
      waitForPicture(this, speech, i);
      const cue = cueOf(this, speech, i);
      line.cues.push(cue);
      this.run(cue, fns);
    });
    this.cue = null;
    this.speaking = null;
    if (line.unpaused !== null) lastPause(this).adds = line.start - line.unpaused;
    endLine(this, line);
  },

  /** A longer rest after the line before it: for what has to sink in. */
  pause(seconds = 1, at = undefined) {
    const before = this.lines.at(-1);
    if (before) before.pause = (before.pause ?? 0) + seconds;
    const { lineFrom } = this;
    const from = Math.max(lineFrom, this.settled);
    this.lineFrom = from + seconds;
    this.rests.push({ from, until: this.lineFrom, site: at, lineFrom });
    this.t = Math.max(this.t, this.lineFrom);
  },
};

function checkLength(film, words, lastWords, at) {
  let first = 0;
  for (const last of new Set(lastWords)) {
    const length = last - first + 1;
    if (length > MOST_WORDS) {
      film.problem(
        `a sentence of ${length} words: "${words.slice(first, first + 5).join(' ')}..."`,
        `make it two sentences of ${MOST_WORDS} words or fewer`,
        at,
      );
    }
    first = last + 1;
  }
}

/** `firstWord`: seconds from the start of the line to its first word. `isPaused`: after a pause(), which ends at `lineFrom`. */
function startOfLine(film, who, firstWord, { lineFrom = film.lineFrom, isPaused = true } = {}) {
  const before = film.lines.at(-1);
  const pictureChanged = film.changedAt > (before?.end ?? Infinity);
  return onNextFrame(
    Math.max(
      before ? endOfRest(before, who) - firstWord : FIRST_LINE_S,
      lineFrom + (isPaused && before?.pause ? TAIL_S : 0.05),
      film.settled + (pictureChanged ? REST.picture - firstWord : 0.1),
      Math.min(film.readableAt, Math.max(lineFrom, film.settled) + MOST_READING_S),
    ),
  );
}

/** The last silence that pause() or think() made. */
const lastPause = ({ rests }) => rests.findLast((rest) => !rest.isToStand);

/** When this line would begin if the pause() right before it were not there; null where there is none. */
function startWithoutPause(film, who, firstWord) {
  const { site, until, lineFrom } = lastPause(film) ?? {};
  const isBefore = site && until === film.lineFrom && film.settled <= until;
  return isBefore ? startOfLine(film, who, firstWord, { lineFrom, isPaused: false }) : null;
}

function endOfRest(before, who) {
  const last = before.words.at(-1);
  return last.end + Math.max(before.who === who ? REST.line : REST.turn, restAfter(last.text));
}

/**
 * The words from this one on are said so much later. The voice is cut there, in its own silence.
 */
function delay({ line, spoken }, word, seconds) {
  if (!word && line.unpaused !== null)
    line.unpaused = Math.max(line.unpaused, line.start + seconds);
  if (!(seconds > 0.005)) return;
  const more = word ? seconds : onNextFrame(seconds);
  const cut = line.rests.find((r) => r.word === word);
  if (!word) line.start += more;
  else if (cut) cut.add += more;
  else line.rests.push({ word, from: spoken[word - 1][1], to: spoken[word][0], add: more });
  for (const w of line.words.slice(word)) {
    w.start += more;
    w.end += more;
  }
  line.end += more;
}

function restAfterSentences(speech) {
  const { line, words, lastWords } = speech;
  for (let i = 1; i < words.length; i++) {
    if (lastWords[i - 1] !== i - 1) continue;
    const rest = line.words[i].start - line.words[i - 1].end;
    delay(speech, i, restAfter(words[i - 1]) - rest);
  }
}

/**
 * When a cue at this word begins: a little before the
 * word; behind the last one at the end of the line.
 */
const beginOf = ({ line }, word) =>
  word < line.words.length ? line.words[word].start - LAST.lead : line.end;

/** The first word of the sentence that this one is in; Infinity behind the last word. */
const openingOf = ({ lastWords }, word) =>
  word < lastWords.length ? lastWords.indexOf(lastWords[word]) : Infinity;

/**
 * The sentence of cue i, or the clause it is in, begins
 * later when something on the screen has to be over first.
 */
function waitForPicture(film, speech, i) {
  const { line, cues } = speech;
  const { word } = cues[i];
  const { lastRun } = film;
  const opening = openingOf(speech, word);
  const isFirstInSentence = opening < Infinity && (cues[i - 1]?.word ?? -1) < opening;
  const quiet = lastRun?.quiet.get(film.cues.length);
  if (quiet) {
    const silentFrom = Math.max(
      film.settled + 0.02,
      film.actionEnd + STAND,
      endBefore(film, line, opening) + BEFORE_PICTURE_S,
      film.goesFrom(),
      film.stillUntil(),
    );
    delay(speech, opening, silentFrom + quiet + standsFor(quiet) - line.words[opening].start);
  } else if (line.index + word > 0) {
    waitForStep(film, speech, i, isFirstInSentence);
    if (isFirstInSentence) waitForStillness(film, speech, word, opening);
  }
  const room = isFirstInSentence && lastRun?.apart.get(`${line.index}|${opening}`);
  if (room) {
    // the picture makes room for what this sentence brings
    const before = Math.max(film.settled, endBefore(film, line, opening), film.stillUntil());
    const free = before + BEFORE_PICTURE_S;
    delay(speech, opening, free + room + LAST.lead - line.words[opening].start);
  }
}

/** The end of the word before this one, which may be the last of the line before. */
const endBefore = (film, line, word) =>
  (line.words[word - 1] ?? film.lines.at(-2).words.at(-1)).end;

/** What sets out before this word does so when think() or rest() is over: the sentence waits for it. */
function waitForStillness(film, speech, word, opening) {
  const { headStarts, landings } = film.lastRun ?? {};
  const i = film.cues.length;
  const early = landings?.get(i)?.long ?? headStarts?.get(i) ?? 0;
  delay(speech, opening, film.stillUntil() + 0.02 + early - beginOf(speech, word));
}

/**
 * What goes on from a step waits until that is over and
 * was seen: with its sentence, or else with its clause.
 */
function waitForStep(film, speech, i, isFirstInSentence) {
  const { line, words, spoken, cues } = speech;
  const { word } = cues[i];
  const needed = () => {
    const followsAtOnce = line.quick || film.lastRun?.landings?.has(film.cues.length);
    const seen = followsAtOnce ? 0 : film.step.t + film.restBefore(film.cues.length);
    return Math.max(film.busy.until + 0.02, seen) - beginOf(speech, word);
  };
  if (isFirstInSentence) {
    delay(speech, openingOf(speech, word), Math.min(needed(), MOST_WAIT_S));
    return;
  }
  const from = cues[i - 1]?.word ?? -1;
  for (let j = Math.min(word, words.length - 1); j > from && j > 0; j--) {
    if (endsClause(words[j - 1]) && spoken[j][0] - spoken[j - 1][1] >= BREATH_S) {
      delay(speech, j, Math.min(needed(), MOST_CLAUSE_WAIT_S));
      return;
    }
  }
}

function cueOf(film, speech, i) {
  const { line, words, lastWords, cues } = speech;
  const { word } = cues[i];
  const isWord = word < words.length;
  const opening = openingOf(speech, word);
  const quiet = film.lastRun?.quiet.get(film.cues.length);
  const at = beginOf(speech, word);
  const next = cues[i + 1];
  film.sentenceEnd = isWord ? line.words[lastWords[word]].end : line.end + LAST.move;
  const isEarlyInSentence =
    isWord &&
    !(cues[i - 1]?.word >= opening) &&
    word - opening <= OPENING_WORDS &&
    line.words[word].start - line.words[opening].start < OPENING_S;
  return {
    line: line.index,
    word: words[word] ?? '(end)',
    at,
    t: at,
    limit: Math.min(film.sentenceEnd, next ? beginOf(speech, next.word) : Infinity),
    // when the next one begins, if nothing makes it wait
    nextAt: next ? beginOf(speech, next.word) : line.end + REST.line - LAST.lead,
    // whether the picture makes room before the next sentence with a cue, as soon as nothing moves
    roomNext: !!film.lastRun?.apart.has(
      next ? `${line.index}|${openingOf(speech, next.word)}` : `${line.index + 1}|0`,
    ),
    source: line.line,
    begins: opening,
    // opens: it begins a sentence; opening: the sentence in whose first words it is
    opens: word === opening,
    opening: isEarlyInSentence && line.index + opening > 0 ? { line, word: opening } : null,
    quiet: quiet && at - line.words[opening].start + standsFor(quiet) + quiet,
    // when the word before it is over
    said: word ? line.words[word - 1].end : (film.lines[line.index - 1]?.end ?? 0),
  };
}

function endLine(film, line) {
  const { end } = line;
  // where a picture stands still before it goes, a ring goes with it and not before
  const isKept = film.pictureRest && film.lastRun?.quiet.has(film.cues.length);
  for (const held of [...film.marks, ...film.focuses]) {
    if (held.hold || held.until < Infinity || held.line > line.index) continue;
    if (isKept) held.hold = true;
    else held.until = end;
  }
  for (const x of film.overlays) {
    if (x.passing && x.seen.target() !== 0) film.dismiss(x, Math.max(end, x.readyAt, x.lands ?? 0));
  }
  film.lineFrom = end;
  film.went = false;
  // what is written between two lines waits for all that the first one set going,
  // and is there before the picture of the second one can come
  film.t = Math.max(
    Math.min(end + 0.1, (line.words.at(-1)?.end ?? end) + BEFORE_PICTURE_S),
    film.settled,
    film.actionEnd + STAND,
  );
  film.sentenceEnd = end + 1.5;
  film.limit = film.sentenceEnd;
}
