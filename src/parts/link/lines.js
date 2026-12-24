// The lines of one moment, and what each of them has to know to find its way.

import { clock } from '../../time/index.js';
import { boxesOverlap } from '../shared/box-overlap.js';
import { grown } from '../shared/way-geometry.js';
import { commonAim } from './aims.js';
import { travelSizes } from './cargo.js';
import { endOf } from './ends.js';
import { boxesNow, commonFrame, obstaclesFor } from './obstacles.js';
import { laneOffset } from './side-lanes.js';

export const LABEL_STYLE = { size: 's', weight: 600 };

/** One line for each leg of a link. `key`: the same for lines that see the same, `solid`: what it must not cross, `near`: the same with some room round it, `frames`: what it is better to go round. */
export function linesAt(film, moment, at) {
  const boxes = boxesNow(film, at);
  return moment.on.flatMap((link) => {
    const all = obstaclesFor(film, link, boxes);
    const solid = all.filter((r) => !r.frame);
    const ends = link.ends.map((end) => endOf(end, at));
    const label = link.tracks.label.target(clock.t);
    const shared = {
      link,
      frames: all.filter((r) => r.frame),
      titles: solid.filter((r) => r.title && r.node.def.layout),
      solidWithEnds: [...solid, ...ends.map((end) => end.box)],
      aim: commonAim(link, moment.picture),
      cargo: travelSizes(link, film.pen()),
      words: label ? film.pen().measure(String(label), LABEL_STYLE) : 0,
    };
    return ends.slice(1).map((b, leg) => {
      const a = ends[leg];
      const otherEnds = ends.filter((end) => end !== a && end !== b);
      const others = [...solid, ...otherEnds.map((end) => ({ ...end.box, node: end.node }))];
      const home = commonFrame(a.node, b.node);
      const picture = moment.picture ?? { links: new Set(moment.on) };
      const line = {
        ...shared,
        leg,
        a,
        b,
        sides: [leg === 0 ? link.now.from : null, leg === ends.length - 2 ? link.now.to : null],
        home: home && { ...at.of(home), node: home },
        lane: laneOffset(picture, link, leg, a, b),
        solid: others,
        near: roomAround(others, a, b),
      };
      return Object.assign(line, { key: keyOf(line) });
    });
  });
}

/** Of two ends that lie on each other a line cannot keep clear. */
export function roomAround(solid, a, b) {
  const near = solid.map((r) => grown(r.most ? { ...r, w: r.most } : r, 8));
  if (!boxesOverlap(a.box, b.box)) near.push(grown(a.box, -8), grown(b.box, -8));
  return near;
}

/** The same for two lines that see the same of all that a line has to know. */
const keyOf = (line) =>
  JSON.stringify([
    line.link.id,
    line.leg,
    line.a.node.id,
    line.b.node.id,
    line.a.r,
    line.a.box,
    line.b.r,
    line.b.box,
    line.lane,
    line.near,
    line.frames.map((r) => [r.x, r.y, r.w, r.h]),
    line.words,
    line.sides,
    line.aim?.id,
    line.home && [line.home.x, line.home.y, line.home.w, line.home.h],
  ]);
