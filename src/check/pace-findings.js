// What is wrong with the pace of the whole film, each with its line and a repair.
import { lineText, short } from '../problems.js';
import { crowdedPictures, MOST_THINGS } from './crowded.js';
import { fastFindings, nearlyFastFindings } from './fast-findings.js';
import { newNames } from './new-names.js';
import { oncePerFilm } from './once.js';
import { returns } from './returns.js';
import { longSilences, silenceText } from './silence.js';
import { sentenceFindings, stepFindings } from './step-findings.js';
import { steps } from './steps.js';
import { story } from './story.js';
import { travels } from './travels.js';
import { inSeconds, startOf } from './wording.js';

/** How much each kind hurts who watches: what cannot be followed or taken in comes first. */
const HURTS = {
  fast: 90,
  silence: 85,
  stands: 80,
  series: 78,
  steps: 70,
  late: 60,
  crowd: 50,
  near: 48,
  back: 45,
  rings: 40,
  pictures: 35,
  end: 32,
  share: 30,
  many: 25,
  names: 20,
};
/** The kinds for which the film is refused. */
const REFUSED = ['fast', 'silence'];

const MOST_WAYS = 3; // at once
const MOST_NAMES = 2; // new ones in a sentence: more than that nobody keeps in mind
const PICTURE_S = 6; // the least between two new pictures
const RINGS_S = 25; // so long nothing but rings and focuses may come while the narrator speaks
const MOVING_SHARE = 0.4; // of the film in which something may be on its way

/** The first names of a list, and how many more there are. */
const firstOf = (names, most) =>
  `${names.slice(0, most).join(', ')}${names.length > most ? ` and ${names.length - most} more` : ''}`;

const silenceFindings = ({ film, all, silences, told }) =>
  silences
    .filter((gap) => !told.has(gap))
    .map((gap) => ({
      kind: 'silence',
      t: gap.t,
      ...silenceText(film, gap, all),
      much: gap.d / 2,
      at: gap.main ? [gap.main] : [],
    }));

const crowdFindings = ({ all }) =>
  all
    .filter((step) => step.atOnce > MOST_WAYS)
    .map((step) => ({
      kind: 'crowd',
      line: step.line,
      t: step.t,
      text: `${step.atOnce} things go different ways at once at ${startOf(step)}`,
      fix: 'one after the other, each at its own words; or let all but one change in its place',
      at: [step],
    }));

/** New pictures too soon after each other. */
function pictureFindings({ film, all }) {
  const pictures = all.filter((step) => step.picture);
  const isCard = ({ t }) => film.chapters.some((chapter) => Math.abs(chapter.t - t) < 0.05);
  // what the viewer knows already is taken in at once
  const isAgain = ({ t, end }) =>
    film.pictures.some((p) => p.isAgain && p.t >= t - 0.01 && p.t <= end);
  return pictures.slice(1).flatMap((step, i) => {
    const before = pictures[i];
    const gap = step.t - before.end;
    if (gap >= PICTURE_S || isCard(step) || isCard(before) || isAgain(step)) return [];
    const text = `a new picture ${inSeconds(gap)} after the last one (line ${lineText(before.line)})`;
    const fix = 'keep the first one and change it in its place, or say more about it';
    return [{ kind: 'pictures', line: step.line, t: step.t, text, fix }];
  });
}

/** Long stretches in which things are ringed one after the other, and nothing happens to any of them. */
const ringFindings = ({ film }) =>
  story(film)
    .unchanged.filter(({ from, to, over, rows }) => {
      const isStill = story(film).still.some((one) => one.over && one.from >= from && one.to <= to);
      return over && !isStill && to - from > RINGS_S && rows.some((row) => row.pointers.length);
    })
    .map(({ from, to, rows }) => ({
      kind: 'rings',
      line: rows[0].line.line,
      t: from,
      text: `nothing but rings for ${inSeconds(to - from)}, sentences ${rows[0].n} to ${rows.at(-1).n}`,
      fix: 'a ring says where to look, not what happens: let one of these sentences change what it speaks of',
    }));

const returnFindings = ({ film }) =>
  returns(film).map(({ parts, gone, t, line }) => {
    const [go, are] = parts.length > 1 ? ['go', 'are'] : ['goes', 'is'];
    return {
      kind: 'back',
      line,
      t,
      text: `${firstOf(parts, 3)} ${go} away at ${inSeconds(gone)} and ${are} back ${inSeconds(t - gone)} later`,
      fix: 'let it stay in its place, pale if need be: .out()',
    };
  });

function shareFindings({ film }) {
  const { crowd } = travels(film);
  const share = crowd.filter((ways) => ways > 0).length / crowd.length;
  if (!(share > MOVING_SHARE)) return [];
  const text = `something is on its way for ${Math.round(share * 100)} % of the film`;
  const fix = 'let more of it change in its place: only what goes or joins has to move';
  return [{ kind: 'share', line: film.lines[0]?.line ?? 0, t: 0, text, fix }];
}

const quoted = (names) => names.map((name) => `"${short(name)}"`).join(', ');

const crowdedFindings = ({ film, all }) =>
  crowdedPictures(film, all).map(({ line, t, names }) => ({
    kind: 'many',
    line,
    t,
    text: `${names.length} named things in one picture: ${quoted(names.slice(0, 4))}, ...`,
    fix: 'take out what this sentence does not need, or let it go pale: .out()',
    much: names.length - MOST_THINGS,
  }));

function nameFindings({ film }) {
  const names = newNames(film);
  return story(film)
    .filter((row) => row.who === 'narrator' && names.get(row).length > MOST_NAMES)
    .map((row) => ({
      kind: 'names',
      line: row.line.line,
      t: row.start,
      text: `${names.get(row).length} new names in one sentence: ${quoted(names.get(row))}`,
      fix: 'one sentence for each, and what it is about happens at its own moment',
    }));
}

/** A last sentence that brings something new. */
function endFindings({ film }) {
  const rows = story(film);
  const end = rows.at(-1);
  if (rows.length <= 5) return [];
  const [name] = newNames(film).get(end);
  const isAllNew = film.pictures.some((p) => p.t > end.start - 1.5 && !p.stay?.length);
  const brings = [
    name && `the new name "${short(name)}"`,
    isAllNew && 'a picture with nothing in it that was there before',
  ].filter(Boolean);
  if (!brings.length) return [];
  const text = `the last sentence brings ${brings.join(' and ')}`;
  const fix = 'end in the picture of the question, with the answer changing in it';
  return [{ kind: 'end', line: end.line.line, t: end.start, text, fix }];
}

/** Each leaves out what an earlier one has told of: the steps and silences in `told`. Findings that hurt the same stay in this order. */
const CHECKS = [
  sentenceFindings,
  stepFindings,
  silenceFindings,
  fastFindings,
  nearlyFastFindings,
  crowdFindings,
  pictureFindings,
  returnFindings,
  ringFindings,
  shareFindings,
  crowdedFindings,
  nameFindings,
  endFindings,
];

/**
 * The worst first, and what has one cause as one.
 * @returns {{ kind, line, t, text, fix, hurts, refuses, split?, untilSpoken?, at }[]} untilSpoken: it says nothing about a film that nobody will speak; split: the word at which a second sentence can begin; at: when the steps begin that it is about
 */
export const findings = oncePerFilm((film) => {
  const all = steps(film);
  const pace = { film, all, silences: longSilences(film, all), told: new Set() };
  return CHECKS.flatMap((find) => find(pace))
    .map(({ much = 0, at = [], ...finding }) => ({
      ...finding,
      hurts: HURTS[finding.kind] + much,
      refuses: REFUSED.includes(finding.kind),
      at: at.map((step) => step.t),
    }))
    .sort((a, b) => b.refuses - a.refuses || b.hurts - a.hurts || a.t - b.t);
});
