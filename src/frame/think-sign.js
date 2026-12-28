// The sign for time to think: the two bars of a pause in a ring that runs out. It lies on the screen and not in the picture, so the camera leaves it where it is, and no check takes it for a part.

import { arc, inspect, STAGE } from '../draw/index.js';
import { clamp } from '../time/index.js';

const DISC_PX = 50;
const BAR = { w: 13, h: 44, apart: 28 };
/** The ring round it: its middle line, and how thick it is. */
const RING = { r: 65, width: 9 };
const FAR_PX = RING.r + RING.width;
const FADE_S = 0.4;
/** The ring moves so many times a second: fewer frames to draw, and nobody sees the steps. */
const STEPS_A_S = 15;
const FROM_EDGE_PX = 110;
const [LEFT, RIGHT] = [FROM_EDGE_PX, STAGE.w - FROM_EDGE_PX];
const [TOP, BOTTOM] = [FROM_EDGE_PX, STAGE.h - FROM_EDGE_PX];
/** The first one in which nothing lies. */
const CORNERS = [
  [RIGHT, BOTTOM],
  [RIGHT, TOP],
  [LEFT, TOP],
  [LEFT, BOTTOM],
];
/** Of the screen: what is larger is the ground. */
const GROUND = 0.5;

/** How much of the room of the sign at x, y these things take. */
function takenAt([x, y], items) {
  const common = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
  return items.reduce(
    (sum, { x0, y0, x1, y1 }) =>
      sum + common(x0, x1, x - FAR_PX, x + FAR_PX) * common(y0, y1, y - FAR_PX, y + FAR_PX),
    0,
  );
}

/** The corner for a rest: the picture may go on by itself in it, so it is looked at three times. */
function cornerFor({ from, until }, frame) {
  const isGround = ({ x0, y0, x1, y1 }) => (x1 - x0) * (y1 - y0) >= GROUND * STAGE.w * STAGE.h;
  const items = [from, (from + until) / 2, until]
    .flatMap((t) => inspect(frame(t)))
    .filter((item) => item.alpha > 0.1 && !isGround(item));
  const taken = CORNERS.map((corner) => takenAt(corner, items));
  return CORNERS[taken.indexOf(Math.min(...taken))];
}

function drawSign(pen, [x, y], left, alpha) {
  pen.group({ x, y, alpha }, () => {
    pen.circle(0, 0, FAR_PX, { fill: 'ground' });
    pen.circle(0, 0, RING.r + RING.width / 2, { stroke: 'line', width: RING.width });
    const style = { stroke: 'ink', width: RING.width, cap: 'flat' };
    if (left > 0) pen.path(arc(0, 0, RING.r, 1 - left, 1), style);
    pen.circle(0, 0, DISC_PX, { fill: 'ink' });
    for (const side of [-1, 1]) {
      const middle = (side * BAR.apart) / 2;
      pen.rect(middle - BAR.w / 2, -BAR.h / 2, BAR.w, BAR.h, { fill: 'ground', radius: 4 });
    }
  });
}

/** Draws the sign of the rest that t lies in; `frame`: the list of what else is seen at a moment. */
export function thinkSigns(film, frame) {
  const rests = film.rests.filter((rest) => rest.isToThink);
  const corners = new Map();
  /** Before anything of this frame is drawn: it asks for other frames. */
  const prepare = (t) => {
    const rest = rests.find(({ from, until }) => t > from && t < until + FADE_S);
    if (rest && !corners.has(rest)) corners.set(rest, cornerFor(rest, frame));
    return rest;
  };
  const draw = (pen, rest, t) => {
    const { from, until } = rest;
    const alpha = clamp((t - from) / FADE_S) * clamp((until + FADE_S - t) / FADE_S);
    const steps = Math.ceil((until - from) * STEPS_A_S);
    const left = clamp(Math.ceil(((until - t) / (until - from)) * steps) / steps);
    drawSign(pen, corners.get(rest), left, alpha);
  };
  return { prepare, draw };
}
