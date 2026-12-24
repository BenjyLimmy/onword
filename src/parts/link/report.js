// Tells the author of lines that are short, cross, run through something or have no room for words.

import { inOneRow } from '../../layout/index.js';
import { quote } from '../../problems.js';
import { boxesOverlap } from '../shared/box-overlap.js';
import { grown, lengthInside, lengthOf } from '../shared/way-geometry.js';
import { crossesBox } from '../shared/way-words.js';
import { crossings, lengthOutside } from './cost.js';

/** A line needs so much to be seen as one. */
const SHORTEST_PX = 48;

export function reportShortLines(film, link, ways) {
  for (const way of ways)
    if (lengthOf(way) < SHORTEST_PX)
      film.problem(
        `${link.title} is only ${Math.round(lengthOf(way))} px long: one sees its head and no line`,
        'put the two further apart, or in one row or column, whose gap makes room for a line',
        link.site,
        `short ${link.id}`,
      );
}

/** Says that the words of a line lie on something, as no place beside it is free. */
export function reportCoveredWords(film, link, words, box) {
  const covered = whatWordsCover(words, box);
  link.crowded ||= !!covered;
  if (covered)
    film.problem(
      `there is no free place for "${words.label}" beside its line: it lies over ${covered}`,
      'use a shorter word, leave the label out, or put the two further apart',
      link.site,
      `label ${link.id}`,
    );
}

function whatWordsCover({ way, others, solid, moment }, box) {
  const thing = solid.find((s) => boxesOverlap(grown(box, -3), s));
  if (thing?.title) return `"${thing.title}"`;
  if (thing) return thing.node?.title ?? 'the words of another line';
  const edge = moment.edges.find((e) => crossesBox(box, e));
  if (edge) return `the edge of ${edge.node.title}`;
  const line = [way, ...others].find(
    (path) => (path !== way || path.length > 2) && lengthInside(path, [grown(box, -4)]) > 8,
  );
  if (!line) return null;
  return line === way ? 'the line itself' : 'another line';
}

/** Says which line still runs through a thing, a title or another line. */
export function reportTangles(film, lines) {
  const repair = ({ a, b }, inTheWay) => inOneRow(film, a.node, b.node, inTheWay);
  const tell = (line, kind, what, remedy) =>
    film.problem(what, remedy, line.link.site, `${kind} ${line.link.id}`);
  lines.forEach((line, i) => {
    const name = nameOf(line);
    const through = whatLineRunsThrough(line);
    if (through)
      tell(
        line,
        'through',
        `${name} runs through ${through.title ? `the title "${through.title}"` : through.node.title}`,
        repairOfSides(line, through) ??
          repair(line, through.node) ??
          'put the two side by side, or show fewer things between them',
      );
    else if (line.home && lengthOutside(line.path, line.home) > 30)
      tell(
        line,
        'leaves',
        `${name} leaves ${line.home.node.title}, in which both stand`,
        'put the two beside each other in it, or draw the line from the frame',
      );
    if (!through && comesFromBehind(line))
      tell(
        line,
        'behind',
        `${name} goes past it and comes back from behind, as something is in its way`,
        repair(line) ??
          'put the two side by side, or let what stands first in the frame be wider than the title',
      );
    for (const other of lines.slice(i + 1))
      if (line.link !== other.link && crossings(line.path, other.path))
        film.problem(
          `${name} crosses ${nameOf(other)}`,
          'put the things in the order in which the lines go to them, or show one of the two at a time',
          line.link.site,
          `crosses ${line.link.id} ${other.link.id}`,
        );
  });
}

/** A line that runs through one of its own two things, as its author chose the side. */
function repairOfSides({ a, b, sides }, { node }) {
  if (node !== a.node && node !== b.node) return null;
  const chosen = ['from', 'to'].map((name, i) => sides[i] && `${name}: ${quote(sides[i])}`);
  const given = chosen.filter(Boolean).join(' and ');
  return given ? `leave ${given} out, then the line finds its sides itself` : null;
}

const nameOf = ({ a, b }) => `the line from ${a.node.title} to ${b.node.title}`;

/** Something between the two, or one of the two where they stand apart. */
function whatLineRunsThrough({ a, b, solid, path }) {
  const isCrossed = (r) => lengthInside(path, [r]) > 24;
  const thing = solid.find(isCrossed);
  if (thing || a.node === b.node || boxesOverlap(a.box, b.box)) return thing;
  return [a, b].map(({ box, node }) => ({ ...grown(box, -8), node })).find(isCrossed);
}

/** Whether a line leaves at the side where the other thing is, goes round that, and ends at its far side. */
function comesFromBehind({ way, a: { box: a }, b: { box: b } }) {
  if (way.kind !== 'bridge') return false;
  const room = {
    top: a.y - b.y - b.h,
    bottom: b.y - a.y - a.h,
    left: a.x - b.x - b.w,
    right: b.x - a.x - a.w,
  };
  return room[way.from] > 30;
}
