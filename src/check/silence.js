// Stretches in which nobody speaks: which step takes so long, why, and what makes it shorter.
import { lineText } from '../problems.js';
import { SILENT } from '../time/index.js';
import { isTimed } from './given-seconds.js';
import { oncePerFilm } from './once.js';
import { countSenders, sendingTimes } from './steps.js';
import { heard, story } from './story.js';
import { singly } from './travels.js';
import { inPixels, inSeconds, startOf, travellerOf } from './wording.js';

const WORDS_A_SECOND = 3.1;

/** Whether the picture makes room in this silence, for what the sentence after it brings. */
const isMakingRoom = (film, after) =>
  !!after && film.apart.has(`${after.line.index}|${after.line.words.indexOf(after.words[0])}`);

/** How long the film rests on its last picture, once nothing moves in it any more. */
const restAtEnd = (film) => film.duration - Math.max(film.lineFrom, film.settled);

/** How long nobody may speak between two sentences, or from the last one to the end of the film. */
function mostSilent(film, { t, d, before, after }, all) {
  const isSpoken = heard(film, before.line) && (!after || heard(film, after.line));
  const isBeforePicture =
    isMakingRoom(film, after) || all.some((step) => step.picture && step.t > t && step.t < t + d);
  // at the end no sentence waits: what the last one is about may come to rest
  const hasMore = isBeforePicture || !after;
  return (
    (isSpoken ? SILENT.spoken : SILENT.estimated) +
    (hasMore ? SILENT.picture : 0) +
    (isBeforePicture ? (film.pictureRest ?? 0) : 0) +
    (after ? 0 : restAtEnd(film)) +
    0.02
  );
}

/** So long a movement may go on without the voice when the author wrote its seconds. */
const MOST_WATCHED_S = 6;
/** Several steps in turn are as long as they say, but for this. */
const ROUNDING_S = 0.01;

const timedEvents = oncePerFilm((film) =>
  film.events.filter((e) => isTimed(film, e)).sort((a, b) => a.t - b.t),
);

/** How much of a silence is filled by movements whose seconds the author wrote. */
function watchedIn(film, gap) {
  const end = gap.t + gap.d;
  let watched = 0;
  let at = gap.t;
  for (const e of timedEvents(film)) {
    const until = Math.min(e.t + e.d, end);
    watched += Math.max(0, until - Math.max(e.t, at));
    at = Math.max(at, until);
  }
  return watched;
}

const hasPause = ({ before, after }) =>
  before.line !== after?.line && (before.line.pause > 0 || before.line.isRested);

/** Whether it is too long for one that no pause() asks for, and not what the author gave the seconds of. */
function isTooLong(film, gap, all) {
  if (gap.d <= mostSilent(film, gap, all)) return false;
  const watched = watchedIn(film, gap);
  return watched > MOST_WATCHED_S + ROUNDING_S || gap.d - watched > mostSilent(film, gap, all);
}

const shareOf = ({ t, end }, gap) => Math.min(end, gap.t + gap.d) - Math.max(t, gap.t);

/** The step that takes most of the time in a silence. The new picture of the sentence after it has some of it for itself. */
function mainStep(steps, gap) {
  const isAwaited = ({ picture, cue }) =>
    picture && cue && gap.after && cue.line === gap.after.line.index;
  const cost = (step) => shareOf(step, gap) - (isAwaited(step) ? SILENT.picture : 0);
  return steps.reduce((a, b) => (a && cost(a) >= cost(b) ? a : b), null);
}

/** Between two rows of the storyboard, and from the last one to the end of the film. */
const gapsOf = (film) =>
  story(film).map((before, i, rows) => {
    const after = rows[i + 1];
    return { before, after, t: before.end, d: (after?.start ?? film.duration) - before.end };
  });

/** The sentences behind which only a pause() makes the silence one on purpose: without it the film would be refused. */
export function silentByPause(film, all) {
  const gaps = gapsOf(film).filter((gap) => hasPause(gap) && isTooLong(film, gap, all));
  return new Set(gaps.map(({ before }) => before.line));
}

/**
 * The silences that are too long, but for those on purpose.
 * @returns {{ before, after, t, d, during, main }[]} before, after: the rows of the storyboard round it, no `after` at the end of the film; during: the steps in it; main: the one that takes the time, or null
 */
export function longSilences(film, all) {
  return gapsOf(film)
    .filter((gap) => !hasPause(gap) && isTooLong(film, gap, all))
    .map((gap) => {
      const end = gap.t + gap.d;
      const during = all.filter((step) => step.t < end - 0.05 && step.end > gap.t + 0.05);
      return { ...gap, during, main: mainStep(during, gap) };
    });
}

/** The last word from which on there are words enough for the step, or undefined. */
function earlierWord(row, { d }, main, all) {
  const isOver = all.findLast((step) => step !== main && step.t < main.t)?.end ?? 0;
  const word = row?.words.findLast((w) => w.start <= main.t - d + 1.2 && w.start >= isOver + 1);
  return word?.text;
}

const shorterWay = (way, earlier) =>
  way.piece
    ? `with { d } it may go on for up to ${MOST_WATCHED_S} s without the voice: make it shorter, or say something while it goes`
    : `put the two it goes between beside each other, or ${earlier}`;

/** Where a step is written: at a word of a sentence, or between two of them. */
const placeOf = (step) => (step.cue ? `at ${startOf(step)}` : 'after the sentence');
/** What stands between two sentences is told with the line of the first one: behind it it is written. */
const lineOfStep = ({ cue }, { before }) => cue?.source ?? before.line.line;

/** Whether several steps fill a silence, none of them more than half of it: then moving one of them is not enough. */
const isShared = (gap) => gap.during.length > 1 && shareOf(gap.main, gap) < gap.d / 2;

/** Which steps fill a silence, with the line of each. */
export function filledBy(gap) {
  if (!isShared(gap)) return `the step ${placeOf(gap.main)} fills it`;
  const each = gap.during.map((step) => {
    const where = `${step.picture ? 'a new picture ' : ''}${placeOf(step)}`;
    return `${where} (line ${lineText(lineOfStep(step, gap))}, ${inSeconds(shareOf(step, gap))})`;
  });
  return `${each.length} steps fill it, each when the one before it has stood for a moment: ${each.join(', then ')}`;
}

/** What to do with the step that takes the time: `it` in the words of the repair. */
function earlierBegin(row, gap, all) {
  const { main } = gap;
  const it = isShared(gap) ? `the one ${placeOf(main)}` : 'it';
  const word = earlierWord(row, gap, main, all);
  if (word && word !== main.word) return `let ${it} begin at "${word}"`;
  return `let ${it} begin some words earlier${row ? '' : ', at a word of the sentence before'}`;
}

/** Why it is silent, and the repair. */
function causeOf(film, gap, all) {
  const { before, after, during, main } = gap;
  if (!main)
    return [
      '',
      `let the picture change earlier, or say ${after ? 'the sentence at once' : 'more'}`,
    ];
  const { cue } = main;
  const isOfRow = cue && before.line.index === cue.line && cue.at < gap.t;
  const row = isOfRow ? before : null;
  const left = row ? row.words.filter((w) => w.end > cue.at + 0.05).length : 0;
  const lasts = inSeconds(main.end - main.t);
  const start = startOf(main);
  const sendings = sendingTimes(main).length;
  if (sendings > 1) {
    return [
      `${sendings} messages one after the other at ${start} take ${lasts}, with ${left} words left to say`,
      countSenders(main) > 1
        ? 'give each message its own sentence, or, when none goes on from another, write all sends first and after them what they bring about: then they go together'
        : 'give each message its own sentence, or send one that stands for all of them',
    ];
  }

  const earlier = earlierBegin(row, gap, all);
  if (isShared(gap)) return [filledBy(gap), `${earlier}, or leave one of them out`];
  const rest = left
    ? `the ${left} words left there last ${inSeconds(left / WORDS_A_SECOND)}`
    : 'no word is left for it';
  const [way] = main.ways.flatMap(singly).sort((a, b) => b.far - a.far);
  if (way && way.far > Math.max(300, left * 170)) {
    const goes = `${travellerOf(film, way)} goes ${inPixels(way.far)} px in ${inSeconds(way.d)}`;
    return [`${goes}${cue ? ` at ${start}` : ''}, and ${rest}`, shorterWay(way, earlier)];
  }
  const step = `the step ${placeOf(main)} lasts ${lasts}`;
  if (!left) return [`${step}, and ${rest}`, earlier];
  const other = during.find((x) => x !== main);
  return [
    `${step}${other ? `, and that at ${startOf(other)} waits for it` : ''}`,
    `${earlier}, or split what it does over two sentences`,
  ];
}

/** @returns {{ line: number, text: string, fix: string }} line: where the movement is written that takes the time, which is most often the sentence before the silence */
export function silenceText(film, gap, all) {
  const [why, fix] = causeOf(film, gap, all);
  const { before, after, main } = gap;
  const nextLine = (after ?? before).line.line;
  const line = main ? lineOfStep(main, gap) : nextLine;
  const next = after?.words.slice(0, 3).map((w) => w.text);
  const at = line === nextLine ? '' : ` (line ${lineText(nextLine)})`;
  const where = next ? `before "${next.join(' ')}"${at}` : 'after the last sentence';
  return {
    line,
    text: `nobody speaks for ${inSeconds(gap.d)} ${where}${why ? `: ${why}` : ''}`,
    fix: `${fix}. A silence on purpose is pause(), or { d: 4 } for what is to be watched in it`,
  };
}
