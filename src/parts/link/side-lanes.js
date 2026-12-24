// How far lines between the same two things stand apart.

import { rig } from '../../part/index.js';
import { travelSizes } from './cargo.js';

const LANE_PX = 62;

/** Lines between the same two things run side by side; each keeps its lane for the whole picture. */
export function laneOffset({ links }, link, leg, a, b) {
  const isLoop = a.node === b.node;
  const legs = legsBetween(links, a.node, b.node);
  if (legs.length < 2) return 0;
  if (legs.length === 3 && !isLoop) {
    // the one without words goes in the middle
    const plain = legs.findIndex((x) => !x.hasWords);
    if (plain >= 0) legs.splice(1, 0, ...legs.splice(plain, 1));
  }
  const n = legs.findIndex((x) => x.link === link && x.leg === leg);
  if (isLoop) return n * LANE_PX;

  const flat = roomBetween(a.box, b.box, 'x', 'w') >= roomBetween(a.box, b.box, 'y', 'h');
  const face = Math.min(...[a.r, b.r].map((r) => (flat ? r.h : r.w))) - 36;
  const sizes = legs.map((x) => {
    const { high, deep, chip, load } = travelSizes(x.link, rig.film.pen());
    return flat ? Math.max(high, deep) : Math.max(chip, load);
  });
  // nothing that travels touches the line beside it
  const wanted = sizes.slice(1).map((size, i) => (size + sizes[i]) / 2 + 20);
  const step = Math.min(Math.max(LANE_PX, ...wanted), face / (legs.length - 1));
  return (n - (legs.length - 1) / 2) * step;
}

const roomBetween = (a, b, from, long) =>
  Math.max(b[from] - a[from] - a[long], a[from] - b[from] - b[long]);

/** The legs of all links that join these two things, in either direction. */
function legsBetween(links, a, b) {
  const legs = [];
  for (const link of links)
    for (let i = 1; i < link.ends.length; i++) {
      const [from, to] = [link.ends[i - 1], link.ends[i]];
      const joins = (from === a && to === b) || (from === b && to === a);
      if (joins) legs.push({ link, leg: i - 1, hasWords: !!link.tracks.label.target() });
    }
  return legs;
}
