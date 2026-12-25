// What goes faster than an eye follows, and what is near to it: which piece, what moves it, and how it is written slowly enough.
import { lineOf } from '../problems.js';
import { pieceCalled, slowerRepair, steadyRepair } from './drawing-repairs.js';
import { isValueOfWords } from './given-seconds.js';
import { moverOf } from './mover.js';
import { heard } from './story.js';
import { FASTEST, isTooFast, rush, singly, travels } from './travels.js';
import { seatOf } from './where.js';
import { inPixels, inSeconds, soDo, travellerOf } from './wording.js';

/** The drawing in which something goes: the one that draws it, or that has the place at which it stands. */
const drawingOf = (way) =>
  way.piece ? way.node : seatOf(way.node, way.t + way.d / 2)?.place.maker;

/** What makes a way slow enough. */
function slowerWay(way, drawing, mover) {
  if (way.flow) return 'let it flow at a lower rate, or let one mark stand for several';
  if (drawing) return slowerRepair(way, mover, FASTEST);
  const least = Math.ceil((way.d * way.peak * 10) / FASTEST[way.words ? 'words' : 'plain']) / 10;
  return way.node.follows.size > 0
    ? `give it ${least} s: .to(..., { d: ${least} }), and put the next change at a later word; or let it go less far`
    : 'let the two stand near each other, or let it go out here and come in there';
}

const whoGoes = (film, way) =>
  way.piece ? `${pieceCalled(way.piece)} in ${travellerOf(film, way)}` : travellerOf(film, way);

/** What goes so fast in one step and one part, the fastest first; of pieces that look the same one. */
function fastTogether({ film, all }, isSoFast) {
  const groups = new Map();
  for (const joined of travels(film).filter(isSoFast)) {
    const step = all.find((s) => s.ways.includes(joined));
    const key = `${step?.line} ${joined.node.id}`;
    const group = groups.get(key) ?? { step, ways: [] };
    group.ways.push(...singly(joined).filter(isSoFast));
    groups.set(key, group);
  }
  return [...groups.values()].map(({ step, ways }) => {
    const looks = new Map();
    for (const way of ways.sort((a, b) => rush(b) - rush(a))) {
      if (!looks.has(way.piece)) looks.set(way.piece, way);
    }
    return { step, ways: [...looks.values()] };
  });
}

const MOST_LOOKED_AT = 6; // pieces for which it is found out what moves them

/** The same, those apart that another state or value moves: each needs its own repair. */
function byMover(film, { step, ways }) {
  const groups = new Map();
  for (const way of ways.slice(0, MOST_LOOKED_AT)) {
    const drawing = way.flow ? null : drawingOf(way);
    const mover = drawing && moverOf(film, drawing, way);
    const key = mover ? `${mover.name} ${mover.line}` : '';
    const group = groups.get(key) ?? { step, drawing, mover, ways: [] };
    group.ways.push(way);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** Each thing in each line that goes too fast to follow, and with it what the same change moves too fast. */
export const fastFindings = (pace) =>
  fastTogether(pace, isTooFast)
    .flatMap((group) => byMover(pace.film, group))
    .map(({ step, drawing, mover, ways }) => {
      const { film } = pace;
      const [way, ...more] = ways;
      const who = whoGoes(film, way);
      const others = soDo(
        more.map(({ piece }) => pieceCalled(piece)),
        3,
      );
      return {
        kind: 'fast',
        line: step?.line ?? way.flow?.cue?.source ?? lineOf(way.node.site),
        t: way.t,
        goer: mover?.name ? `${who} ${mover.name}` : undefined,
        text: `${who} goes ${way.flow ? '' : `${inPixels(way.far)} px in ${inSeconds(way.d)}, `}${inPixels(way.peak)} px a second${way.flow ? '' : ' at its fastest'}: nobody can follow that${others}`,
        fix: slowerWay(way, drawing, mover),
        much: Math.min(9, way.peak / 1000),
        at: step ? [step] : [],
      };
    });

const NEARLY = 0.85; // of the highest speed: with the times of the voice it may be over it

/** Whether this change lasts as long as the words about it, which the voice has not said yet. */
function isEstimated(film, { value, key }) {
  const line = film.lines.findLast(({ start }) => start <= key.t) ?? film.lines[0];
  if (!line || heard(film, line)) return false;
  return value ? isValueOfWords(film, { value, ...key }) : !!key.isAsLongAsWords;
}

/** What passes with estimated times, and may not with those of the voice. */
export function nearlyFastFindings(pace) {
  const { film } = pace;
  return fastTogether(pace, (way) => !way.flow && !isTooFast(way) && rush(way) > NEARLY)
    .flatMap((group) => byMover(film, group))
    .filter(({ mover }) => mover?.key.d && isEstimated(film, mover))
    .map(({ step, mover, ways: [way] }) => ({
      kind: 'near',
      line: step?.line ?? lineOf(way.node.site),
      t: way.t,
      text: `${whoGoes(film, way)} goes ${inPixels(way.peak)} px a second with estimated times, and ${inPixels(FASTEST[way.words ? 'words' : 'plain'])} is the most: with those of the voice it may be too fast`,
      fix: steadyRepair(mover),
      untilSpoken: true,
      at: step ? [step] : [],
    }));
}
