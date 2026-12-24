// What is wrong with the pace of the whole film, each with its line and a repair.
import { lineOf, short } from '../problems.js';
import { crowdedPictures, MOST_THINGS } from './crowded.js';
import { pieceCalled, slowerRepair } from './drawing-repairs.js';
import { newNames } from './new-names.js';
import { oncePerFilm } from './once.js';
import { returns } from './returns.js';
import { longSilences, silenceText } from './silence.js';
import { sentenceFindings, stepFindings } from './step-findings.js';
import { steps } from './steps.js';
import { story } from './story.js';
import { FASTEST, isTooFast, travels } from './travels.js';
import { seatOf } from './where.js';
import { inPixels, inSeconds, startOf, travellerOf } from './wording.js';

/** How much each kind hurts who watches: what cannot be followed or taken in comes first. */
const HURTS = {
  fast: 90,
  silence: 85,
  stands: 80,
  series: 78,
  steps: 70,
  late: 60,
  crowd: 50,
  back: 45,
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
const MOVING_SHARE = 0.4; // of the film in which something may be on its way

/** The first names of a list, and how many more there are. */
const firstOf = (names, most) =>
  `${names.slice(0, most).join(', ')}${names.length > most ? ` and ${names.length - most} more` : ''}`;

const silenceFindings = ({ film, all, silences, told }) =>
  silences
    .filter((gap) => !told.has(gap))
    .map((gap) => ({
      kind: 'silence',
      line: (gap.after ?? gap.before).line.line,
      t: gap.t,
      ...silenceText(film, gap, all),
      much: gap.d / 2,
      at: gap.main ? [gap.main] : [],
    }));

/** What makes a way slow enough. */
function slowerWay(film, way) {
  if (way.flow) return 'let it flow at a lower rate, or let one mark stand for several';
  if (way.piece) return slowerRepair(film, way, FASTEST);
  const seat = seatOf(way.node, way.t + way.d / 2);
  if (seat) return slowerRepair(film, { ...way, node: seat.place.maker }, FASTEST);
  const least = Math.ceil((way.d * way.peak * 10) / FASTEST[way.words ? 'words' : 'plain']) / 10;
  return way.node.follows.size > 0
    ? `give it ${least} s: .to(..., { d: ${least} }), and put the next change at a later word; or let it go less far`
    : 'let the two stand near each other, or let it go out here and come in there';
}

const whoGoes = (film, way) =>
  way.piece ? `${pieceCalled(way.piece)} in ${travellerOf(film, way)}` : travellerOf(film, way);

/** The fastest way of each thing in each line that is too fast to follow. */
function fastFindings({ film, all }) {
  const fastest = new Map();
  for (const way of travels(film).filter(isTooFast)) {
    const step = all.find((s) => s.ways.includes(way));
    const key = `${step?.line} ${way.node.id}`;
    if (!(fastest.get(key)?.way.peak >= way.peak)) fastest.set(key, { step, way });
  }
  return [...fastest.values()].map(({ step, way }) => ({
    kind: 'fast',
    line: step?.line ?? way.flow?.cue?.source ?? lineOf(way.node.site),
    t: way.t,
    text: `${whoGoes(film, way)} goes ${way.flow ? '' : `${inPixels(way.far)} px in ${inSeconds(way.d)}, `}${inPixels(way.peak)} px a second${way.flow ? '' : ' at its fastest'}: nobody can follow that`,
    fix: slowerWay(film, way),
    much: Math.min(9, way.peak / 1000),
    at: step ? [step] : [],
  }));
}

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
function pictureFindings({ all }) {
  const pictures = all.filter((step) => step.picture);
  return pictures.slice(1).flatMap((step, i) => {
    const before = pictures[i];
    const gap = step.t - before.end;
    if (gap >= PICTURE_S) return [];
    const text = `a new picture ${inSeconds(gap)} after the last one (line ${before.line})`;
    const fix = 'keep the first one and change it in its place, or say more about it';
    return [{ kind: 'pictures', line: step.line, t: step.t, text, fix }];
  });
}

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
  crowdFindings,
  pictureFindings,
  returnFindings,
  shareFindings,
  crowdedFindings,
  nameFindings,
  endFindings,
];

/**
 * The worst first, and what has one cause as one.
 * @returns {{ kind, line, t, text, fix, hurts, refuses, split?, at }[]} split: the word at which a second sentence can begin; at: when the steps begin that it is about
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
