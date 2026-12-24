// Where the words of a link stand beside its line.

import { clock } from '../../time/index.js';
import { boxesPassed, spotsByCost, steadySpots, wordsAt } from '../shared/way-words.js';
import { largestLoad } from './cargo.js';
import { LABEL_STYLE } from './lines.js';
import { reportCoveredWords, reportShortLines } from './report.js';

/** For the place of a line without words. */
const NO_WORDS_PX = 60;

/** Gives the plan of a link the `spot` of its words, when every line is known: one place as long as their line stays as it is, and the same one after that where it is free. */
export function placeWords(film, setClock, link, moments) {
  const groups = [];
  for (const moment of moments) {
    if (!moment.on.includes(link) || (moment.only && moment.only !== link)) continue;
    setClock(moment.from + 0.001);
    const words = wordsAtMoment(film, link, moment);
    const before = groups.at(-1);
    if (before && staysAsItIs(before.at(-1), words)) before.push(words);
    else groups.push([words]);
  }
  steadySpots(groups).forEach((spot, i) => {
    for (const words of groups[i]) {
      words.plan.spot = spot;
      if (!words.label) continue;
      const box = wordsAt(words.way, spot, words.width, words.load);
      if (!words.moment.only) reportCoveredWords(film, link, words, box);
      words.moment.words.push(box);
    }
  });
}

/** The words of a link at one moment: `way`, the leg beside which they stand, and what every spot there would cost. */
function wordsAtMoment(film, link, moment) {
  const { lines, frame, edges, picture } = moment;
  const plan = link.plan.find((p) => p.from === moment.from);
  const ways = lines.filter((line) => line.link === link).map((line) => line.path);
  if (!moment.only) reportShortLines(film, link, ways);
  plan.leg = Math.floor((ways.length - 1) / 2);
  const way = ways[plan.leg];
  const label = String(link.tracks.label.target(clock.t) ?? '');
  const width = label ? film.pen().measure(label, LABEL_STYLE) : NO_WORDS_PX;
  const load = largestLoad(link);
  const others = lines.map((line) => line.path).filter((path) => path !== way);
  const solid = [...plan.solid, ...moment.words];
  const travelling = lines
    .filter((line) => line.link !== link && largestLoad(line.link))
    .flatMap((line) => boxesPassed(line.path, largestLoad(line.link)));
  const spots = spotsByCost(way, width, {
    solid: [...solid, ...travelling],
    edges,
    ways: others,
    carries: load,
    side: plan.legs[plan.leg].lane > 0 ? -1 : 1,
    frame,
  });
  return { moment, picture, plan, spots, label, width, load, way, others, solid };
}

const staysAsItIs = (before, now) =>
  before.picture === now.picture &&
  before.label === now.label &&
  before.way.length === now.way.length &&
  before.way.every(([x, y], i) => Math.hypot(x - now.way[i][0], y - now.way[i][1]) < 1);
