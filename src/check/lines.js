// Lines that are not drawn, or that go round their part on the wrong side.
import { inOneRow } from '../layout/index.js';
import { called, quote } from '../problems.js';
import { atTime } from './wording.js';

const APART_PX = 30; // two parts so far from each other are clearly side by side
const ROUND_PX = 12;

/** A moment at which the plan of a line that begins at `from` can be seen. */
const seenAt = (film, { from, to }) =>
  Math.min(from + 1.5, (from + Math.min(to, film.duration)) / 2);

/** A line to something that has no place in the picture is not drawn. */
export function linesNotDrawn(film) {
  for (const line of film.overlays) {
    if (line.told) continue;
    for (const stretch of line.plan ?? []) {
      const t = seenAt(film, stretch);
      const isPlaceless = (end) => film.presence(end) > 0.5 && !film.place(end).k;
      const lost = film.at(t, () => line.seen.at(t) > 0.5 && line.ends?.find(isPlaceless));
      if (!lost) continue;
      film.problem(
        `${line.title} is not drawn ${atTime(t)}: ${lost.title} has no place in the picture`,
        'show it, or add it to what is shown, before the link comes',
        line.site,
        `adrift ${line.id}`,
      );
    }
  }
}

function edgesOf(film, node, line) {
  const { x, y, w, h, k = 1 } = film.outline(node, line);
  return { left: x, right: x + w * k, top: y, bottom: y + h * k };
}

/** The side away from its target on which a way leaves its part, or nothing. */
function wrongSide(way, from, to) {
  const xs = way.map(([x]) => x);
  const ys = way.map(([, y]) => y);
  const past = {
    left: to.left - from.right > APART_PX && from.left - Math.min(...xs),
    right: from.left - to.right > APART_PX && Math.max(...xs) - from.right,
    top: to.top - from.bottom > APART_PX && from.top - Math.min(...ys),
    bottom: from.top - to.bottom > APART_PX && Math.max(...ys) - from.bottom,
  };
  return Object.keys(past).find((side) => past[side] > ROUND_PX);
}

/** Whether something is told of this line already: that is enough. */
const isTold = (film, line) => {
  const key = new RegExp(`^(through|leaves|behind) ${line.id}\\|`);
  return film.problems.some((p) => key.test(p.key));
};

function repairOf(film, line, from, to) {
  const side = line.now.from;
  if (side) return `leave from: ${quote(side)} out, then the line finds its sides itself`;
  return inOneRow(film, from, to) ?? 'put the two side by side, with nothing between them';
}

/** A line whose target is clearly on one side of its part, and that goes round the part on the other. */
export function linesRoundTheBack(film) {
  for (const line of film.overlays) {
    for (const stretch of line.plan ?? []) {
      if (stretch.to - stretch.from < 0.3 || isTold(film, line)) continue;
      const t = seenAt(film, stretch);
      film.drawn(t);
      const { ways } = line.s; // as they are in that frame
      film.at(t, () => {
        if (film.presence(line) < 0.5 || !ways) return;
        for (const [i, way] of ways.entries()) {
          const [from, to] = [line.ends[i], line.ends[i + 1]];
          const side = wrongSide(way, edgesOf(film, from, line), edgesOf(film, to, line));
          if (!side) continue;
          const name = called(from, film, t);
          film.problem(
            `the line from ${name} to ${called(to, film, t)} goes round ${name} on the side away from its target (${side}) ${atTime(t)}`,
            repairOf(film, line, from, to),
            line.site,
            `backwards ${line.id}`,
          );
        }
      });
    }
  }
}
