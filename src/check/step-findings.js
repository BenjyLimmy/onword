// What is wrong with the pace from one step to the next.

import { lineText, short } from '../problems.js';
import { filledBy } from './silence.js';
import { sendingTimes } from './steps.js';
import { story } from './story.js';
import { inSeconds, startOf } from './wording.js';

/** The result of a step has to stand so long before the next one goes somewhere, or before a new picture takes it away. */
const STANDS_S = 0.3;
/** What only changes in its place may follow at once, but not begin long before the other is over. */
const EARLY_S = 0.6;
const LATE_S = 1; // that a change comes after its word
const SERIES_S = 1.6; // messages closer together are a series
const DOING_LETTERS = 60; // of what a step does

/** Whether it is said with say.quick: then the haste is wanted. */
const isQuick = (film, step) => !!(step?.cue && film.lines[step.cue.line].quick);

/** Whether the next step comes before the result of this one can be taken in. */
function isHurried({ next, rest, talks, moves, shows }) {
  if (!next) return false;
  const goesOn = talks && next.talks;
  const hasToStand = next.moves && !goesOn && (moves || shows || next.picture);
  return rest < (hasToStand ? STANDS_S : -EARLY_S);
}

/** Whether other words are said before the change of this word begins. */
function isLate(film, { cue, t }) {
  if (!cue || t - cue.at <= LATE_S) return false;
  return film.lines[cue.line].words.some((w) => w.start > cue.at + 0.3 && w.start < t - 0.1);
}

/** The sentence in which the word of a step is said, or null. */
function rowOf(film, { cue, word }) {
  if (!cue || word === '(end)') return null;
  return story(film).findLast((r) => r.line.index === cue.line && cue.at >= r.start - 0.2);
}

/** Where a sentence with several steps can be cut: at the second one. */
function splitAt(film, [first, ...others]) {
  const second = others.find(({ cue }) => cue && cue !== first.cue);
  if (!second) return undefined;
  const { cue, word } = second;
  return { line: film.lines[cue.line].line, after: first.cue.at, at: cue.at, word };
}

/** More than one step that moves something in one sentence: one cause for rests that are too short, changes after their words and long silences. */
function severalSteps({ film, all, silences, told }, row) {
  const own = all.filter((step) => step.moves && rowOf(film, step) === row);
  if (own.length < 2 || row.line.quick) return [];
  const hurried = own.filter((step) => isHurried(step) && own.includes(step.next));
  const late = own.filter((step) => isLate(film, step));
  const silent = silences.filter((gap) => own.includes(gap.main));
  const facts = [];
  if (hurried.length) {
    const [first] = hurried;
    facts.push(`the result of ${startOf(first)} stands for only ${inSeconds(first.rest)}`);
  }
  if (late.length) {
    const [first] = late;
    const after = inSeconds(first.t - first.cue.at);
    facts.push(`what ${startOf(first)} is about comes ${after} after the word`);
  }
  if (silent.length) {
    const longest = silent.reduce((a, b) => (a.d >= b.d ? a : b));
    facts.push(`nobody speaks for ${inSeconds(longest.d)}, ${filledBy(longest)}`);
  }
  if (!facts.length) return [];
  for (const one of [...hurried, ...late, ...silent]) told.add(one);
  const kind = hurried.length ? 'stands' : 'steps';
  return [
    {
      kind: silent.length ? 'silence' : kind,
      line: row.line.line,
      t: own[0].t,
      text: `${own.length} steps in one sentence, at ${own.map(startOf).join(', ')}: ${facts.join('; ')}`,
      fix: 'one sentence for each step that moves something, or let one of them change in its place',
      much: own.length,
      split: splitAt(film, own),
      at: own,
    },
  ];
}

/** What a step does, behind the word at which it is written: between two lines there is none to find it by. */
const doing = ({ leads }) => (leads ? ` (${short(leads, DOING_LETTERS)})` : '');

/** That the next step comes too soon after this one, or before it is over. */
function hurryText(step) {
  const { line, rest, next } = step;
  const start = startOf(step);
  const where = line === next.line ? '' : ` (line ${lineText(line)})`;
  if (rest < -0.05) {
    return `the step at ${startOf(next)} begins ${inSeconds(-rest)} before that of ${start}${where} is over`;
  }
  const stands = `stands for only ${inSeconds(rest)} before`;
  if (step.word === null && next.word === null) {
    return `what the code before the line does first${doing(step)} ${stands} what comes next there${doing(next)}: nobody sees it`;
  }
  const then = next.picture ? 'the next picture' : `the step at ${startOf(next)}${doing(next)}`;
  return `the result of ${start}${where}${doing(step)} ${stands} ${then}`;
}

function hurryMend({ word, next }, isOneSentence) {
  if (isOneSentence) {
    return 'give the second its own sentence: then a second is left between the two; a quick series on purpose is say.quick`...`';
  }
  if (word === null && next.word === null) {
    return 'write pause(1) between the two, or the second at a word of the line';
  }
  return 'begin the first some words earlier, or say more before the second';
}

/** A step whose result the next one takes away. */
function hurriedStep({ film, told }, step) {
  const { next, rest, end } = step;
  if (!isHurried(step) || told.has(step) || isQuick(film, step) || isQuick(film, next)) return [];
  const row = rowOf(film, step);
  const isOneSentence = !!row && row === rowOf(film, next);
  return [
    {
      kind: 'stands',
      line: next.line,
      t: end,
      text: hurryText(step),
      fix: hurryMend(step, isOneSentence),
      much: rest < 0.2 ? 5 : -5,
      ...(isOneSentence && { split: splitAt(film, [step, next]) }),
      at: [step, next],
    },
  ];
}

/** What arrives and is moved on by the same function. */
function movedOn({ film }, step) {
  const { within, line } = step;
  if (!within || within.stands >= STANDS_S || isQuick(film, step)) return [];
  const text = `what arrives at ${startOf(step)} stands for only ${inSeconds(within.stands)} before the parts move`;
  const fix = 'move the parts at a later word';
  return [{ kind: 'stands', line, t: within.t, text, fix, at: [step] }];
}

/** Whether each message of a step stands there as a thing of its own when it has arrived. */
const areAllKept = (film, step) =>
  film.nodes.filter(({ met }) => met && met.cue === step.cue).every(({ handed }) => handed);

function seriesOfMessages({ film }, step) {
  const times = sendingTimes(step);
  const apart = (times.at(-1) - times[0]) / (times.length - 1);
  if (times.length < 3 || isQuick(film, step) || apart >= SERIES_S) return [];
  if (areAllKept(film, step)) return [];
  return [
    {
      kind: 'series',
      line: step.line,
      t: step.t,
      text: `${times.length} messages one after the other at ${startOf(step)}, ${inSeconds(apart)} apart: what each of them does cannot be seen`,
      fix: 'send the first at its own word and say what it does, then the others together: over different links they leave at once; a quick series on purpose is say.quick`...`',
      much: times.length,
      at: [step],
    },
  ];
}

function lateStep({ film, told }, step) {
  const { cue, line, t, word } = step;
  if (!isLate(film, step) || told.has(step)) return [];
  const isKnown = film.problems.some(
    (p) => p.key.startsWith(`waits ${cue.word}|`) && p.line === line,
  );
  if (isKnown) return [];
  return [
    {
      kind: 'late',
      line,
      t,
      text: `what ${startOf(step)} is about begins ${inSeconds(t - cue.at)} after the word`,
      fix: 'give it its own sentence: that waits until the step before it is over',
      split: { line: film.lines[cue.line].line, word, at: cue.at },
      at: [step],
    },
  ];
}

export const sentenceFindings = (pace) =>
  story(pace.film).flatMap((row) => severalSteps(pace, row));

export const stepFindings = (pace) =>
  pace.all.flatMap((step) => [
    ...hurriedStep(pace, step),
    ...movedOn(pace, step),
    ...seriesOfMessages(pace, step),
    ...lateStep(pace, step),
  ]);
