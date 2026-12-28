// Stretches in which nobody speaks: which step takes so long, why, and what makes it shorter.
import { lineText } from '../problems.js';
import { SILENT } from '../time/index.js';
import { isTimed } from './given-seconds.js';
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
    (after ? 0 : restAtEnd(film)) +
    0.02
  );
}

/** So long a movement may go on without the voice when the author wrote its seconds. */
const MOST_WATCHED_S = 6;
/** Several steps in turn are as long as they say, but for this. */
const ROUNDING_S = 0.01;

/** How much of a silence is filled by movements whose seconds the author wrote. */
function watchedIn(film, gap) {
  const end = gap.t + gap.d;
  let watched = 0;
  let at = gap.t;
  for (const e of film.events.filter((x) => isTimed(film, x)).sort((a, b) => a.t - b.t)) {
    const until = Math.min(e.t + e.d, end);
    watched += Math.max(0, until - Math.max(e.t, at));
    at = Math.max(at, until);
  }
  return watched;
}

/** Whether a silence is on purpose: by pause(), or by the seconds of what is to be watched in it. */
function isWanted(film, gap, all) {
  const { before, after, d } = gap;
  if (before.line !== after?.line && before.line.pause > 0) return true;
  const watched = watchedIn(film, gap);
  return watched <= MOST_WATCHED_S + ROUNDING_S && d - watched <= mostSilent(film, gap, all);
}

/** The step that takes most of the time in a silence. */
function mainStep(steps, from, to) {
  const share = (step) => Math.min(step.end, to) - Math.max(step.t, from);
  return steps.reduce((a, b) => (a && share(a) >= share(b) ? a : b), null);
}

/**
 * The silences that are too long, but for those on purpose.
 * @returns {{ before, after, t, d, during, main }[]} before, after: the rows of the storyboard round it, no `after` at the end of the film; during: the steps in it; main: the one that takes the time, or null
 */
export function longSilences(film, all) {
  const rows = story(film);
  return rows
    .map((before, i) => {
      const after = rows[i + 1];
      return { before, after, t: before.end, d: (after?.start ?? film.duration) - before.end };
    })
    .filter((gap) => gap.d > mostSilent(film, gap, all) && !isWanted(film, gap, all))
    .map((gap) => {
      const end = gap.t + gap.d;
      const during = all.filter((step) => step.t < end - 0.05 && step.end > gap.t + 0.05);
      return { ...gap, during, main: mainStep(during, gap.t, end) };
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

  const word = earlierWord(row, gap, main, all);
  const earlier =
    word && word !== main.word
      ? `let it begin at "${word}"`
      : `let it begin some words earlier${row ? '' : ', at a word of the sentence before'}`;
  const rest = left
    ? `the ${left} words left there last ${inSeconds(left / WORDS_A_SECOND)}`
    : 'no word is left for it';
  const [way] = main.ways.flatMap(singly).sort((a, b) => b.far - a.far);
  if (way && way.far > Math.max(300, left * 170)) {
    const goes = `${travellerOf(film, way)} goes ${inPixels(way.far)} px in ${inSeconds(way.d)}`;
    return [`${goes}${cue ? ` at ${start}` : ''}, and ${rest}`, shorterWay(way, earlier)];
  }
  const step = `the step at ${start} lasts ${lasts}`;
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
  const line = main?.cue?.source ?? nextLine;
  const next = after?.words.slice(0, 3).map((w) => w.text);
  const at = line === nextLine ? '' : ` (line ${lineText(nextLine)})`;
  const where = next ? `before "${next.join(' ')}"${at}` : 'after the last sentence';
  return {
    line,
    text: `nobody speaks for ${inSeconds(gap.d)} ${where}${why ? `: ${why}` : ''}`,
    fix: `${fix}. A silence on purpose is pause(), or { d: 4 } for what is to be watched in it`,
  };
}
