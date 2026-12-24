// The plan of all links for the whole film, made once after the layout.

import { clock } from '../../time/index.js';
import { isUnderLargerTitle, shrinkTitles } from '../shared/frame-titles.js';
import { boxesPassed } from '../shared/way-words.js';
import { findAims } from './aims.js';
import { askForRoom } from './detours.js';
import { followPlan } from './follow-plan.js';
import { linesAt } from './lines.js';
import { momentsOf } from './moments.js';
import { reportTangles } from './report.js';
import { routeLines } from './routing.js';
import { joinLines, priceChanges, priceWays } from './standing.js';
import { placeWords } from './word-places.js';

/** A larger title is a wish, a message that runs over it a fault: then all is planned again with the least title. */
export function settleLinks(film, setClock, def) {
  findAims(film, setClock, def);
  const told = film.problems.length;
  const inTheWay = planLinks(film, setClock, def);
  if (!inTheWay.size) return;
  shrinkTitles(inTheWay);
  film.problems.length = told;
  planLinks(film, setClock, def);
}

/** Gives every link its `plan`: the ways of its legs and the spot of its words, for each moment. Returns the frames whose larger titles something sent would pass over. */
function planLinks(film, setClock, def) {
  const inTheWay = new Set();
  const links = film.overlays.filter((link) => link.def === def && link.homes.length);
  for (const link of links) {
    link.plan = [];
    link.kept = null;
    link.crowded = false;
  }
  if (!links.length) return inTheWay;
  const moments = momentsOf(film, setClock, links).filter((moment) => moment.on.length);
  const priced = new Map();
  for (const moment of moments) {
    setClock(moment.from + 0.001);
    lookAt(film, moment);
    priceWays(moment.lines, moment.frame, priced);
  }
  const standing = moments.filter((moment) => !moment.only);
  standing.slice(1).forEach((moment, i) => {
    if (standing[i].picture === moment.picture) joinLines(standing[i].lines, moment.lines);
  });
  const known = new Map();
  for (const moment of moments) {
    setClock(moment.from + 0.001);
    planMoment(film, moment, known);
    for (const node of largeTitlesPassed(film, moment)) inTheWay.add(node);
  }
  for (const link of links) placeWords(film, setClock, link, moments);
  for (const link of links) keepLeaving(film, setClock, link);
  return inTheWay;
}

/** Gives a moment its `lines` and what they have to know. */
function lookAt(film, moment) {
  const [first] = moment.on;
  const { w, h } = film.place(first);
  const at = boxesSeenBy(film, first);
  const framed = film.nodes.filter((node) => hasTitledBorder(film, node));
  const edges = framed.map((node) => ({ ...at.of(node), node }));
  const lines = linesAt(film, moment, at);
  Object.assign(moment, { lines, frame: { w, h }, at, edges, words: [] });
}

/** Finds the ways of all lines at this moment. Where nothing has moved since a `known` one, they stay. */
function planMoment(film, moment, known) {
  const { lines, frame, at } = moment;
  lines.forEach(priceChanges);
  const key = lines.map((line) => `${line.key} ${line.ways.map((way) => way.change)}`).join();
  const same = known.get(key);
  if (same)
    lines.forEach((line, i) => {
      line.way = same[i].way;
      line.path = same[i].path;
    });
  else {
    routeLines(lines, frame, at);
    known.set(key, lines);
    if (!moment.only) reportTangles(film, lines);
    for (const line of lines) askForRoom(film, line);
  }
  for (const link of moment.only ? [moment.only] : moment.on) {
    const own = lines.filter((line) => line.link === link);
    const legs = own.map((line) => line.way);
    link.plan.push({ from: moment.from, to: moment.to, legs, solid: own[0].solidWithEnds });
  }
}

const boxesSeenBy = (film, link) => ({
  of: (node) => film.local(node, link),
  outline: (node) => film.outline(node, link),
});

const hasTitledBorder = (film, node) =>
  node.framed &&
  node.now.label &&
  film.presence(node) > 0.5 &&
  !(node.tracks.folded.target(clock.t) > 0.5) &&
  node.homes.length;

/** The frames whose title was made larger, so that now something passes over it that travels on these lines. */
function largeTitlesPassed(film, { lines, at }) {
  const passed = [];
  for (const { cargo, path, titles } of lines) {
    const w = Math.max(cargo.chip, cargo.load);
    const h = Math.max(cargo.high, cargo.deep);
    if (!w) continue;
    for (const box of boxesPassed(path, { w: w + 16, h: h + 16 }))
      for (const { node } of titles)
        if (isUnderLargerTitle(film.pen(), node, at.of(node), box)) passed.push(node);
  }
  return passed;
}

/** While a link leaves it stays as it was, wherever its ends go. */
function keepLeaving(film, setClock, link) {
  for (const key of link.seen.keys) {
    if (!key.d || key.to) continue;
    setClock(key.t - 0.001);
    const s = Object.assign(link.read(), boxesSeenBy(film, link));
    followPlan(link, s);
    const { ways, stops, spot, leg } = s;
    link.kept ??= new Map();
    link.kept.set(key, { ways, stops, spot, leg });
  }
}
