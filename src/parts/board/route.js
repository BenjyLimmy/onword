// The ways on a board: straight where they can be, else with as few turns as there may be, round what stands between.

/** Between a way and a thing that it goes round. */
const PAST_PX = 26;
/** A turn costs as much as so many px. */
const TURN_COST = 160;
/** The stretch with the head on it, and what each px costs that it lacks. */
const TIP_PX = 44;
const SHORT_COST = 6;
/** What a px beside a thing costs, right at it; and to go across another way. */
const BESIDE_COST = 3;
const ACROSS_COST = 60;
/** Nearer to the edge of the picture a way goes only where it must. */
const EDGE_PX = 36;
const MARGIN_PX = 24;
const EDGE_COST = 260;
/** From the end of a side: nearer to it no way begins. */
const CORNER_PX = 28;
/** So far apart two heads at one side of a thing are seen as two. */
const HEADS_PX = 44;

const middle = (a, b) => (a + b) / 2;
const common = (a0, a1, b0, b1) => {
  const [from, to] = [Math.max(a0, b0) + CORNER_PX, Math.min(a1, b1) - CORNER_PX];
  return to >= from ? middle(from, to) : null;
};

/** Where a way may leave a box: { x, y, dx, dy }. One that belongs to a line or a row leaves at a side, at its level. */
function doorsOf({ box, level, isInside }, other) {
  const [x0, y0, x1, y1] = [box.x, box.y, box.x + box.w, box.y + box.h];
  const inside = (v) => v !== null && v > y0 + 8 && v < y1 - 8;
  const y =
    level ??
    (inside(other.level ?? null)
      ? other.level
      : (common(y0, y1, other.box.y, other.box.y + other.box.h) ?? middle(y0, y1)));
  const sides = [
    { x: x1, y, dx: 1, dy: 0 },
    { x: x0, y, dx: -1, dy: 0 },
  ];
  if (isInside) return sides;
  const x = common(x0, x1, other.box.x, other.box.x + other.box.w) ?? middle(x0, x1);
  return [...sides, { x, y: y1, dx: 0, dy: 1 }, { x, y: y0, dx: 0, dy: -1 }];
}

const crosses = ([ax, ay], [bx, by], { x, y, w, h }) =>
  Math.min(ax, bx) < x + w - 1 &&
  Math.max(ax, bx) > x + 1 &&
  Math.min(ay, by) < y + h - 1 &&
  Math.max(ay, by) > y + 1;

/**
 * The points of a way from `a` to `b`, each { box, level, isInside }, past these boxes; null when there is none.
 * It is looked for from its end, where the head needs room.
 */
export function routeBetween(a, b, options = {}) {
  return (
    wayBetween(a, b, { ...options, apart: HEADS_PX }) ??
    wayBetween(a, b, options) ??
    wayBetween(a, b, { ...options, isTight: true })
  );
}

/** `apart`: so far from the head of one is the end of another. `isTight`: with no other side left, a way begins or ends beside the end of another one. */
function wayBetween(a, b, options) {
  const {
    others = [],
    lines: drawn = [],
    shift = 0,
    apart = PAST_PX / 2,
    isTight = false,
  } = options;
  const boxes = [a.box, b.box, ...others];
  // where an arrow comes in none goes out, if there is another side
  const isBusy = (door, at) =>
    drawn.some((points) => {
      const [x, y] = points.at(at);
      return Math.abs(door.x - x) + Math.abs(door.y - y) < apart;
    });
  const beside = (door, at) => (isTight && isBusy(door, at) ? moved(door, PAST_PX) : door);
  const [starts, ends] = [
    [doorsOf(a, b), -1],
    [doorsOf(b, a), 0],
  ].map(([doors, at]) => doors.map((door) => beside(shift ? moved(door, shift) : door, at)));
  const xs = linesOf(
    boxes,
    'x',
    'w',
    [...starts, ...ends].map(({ x }) => x),
  );
  const ys = linesOf(
    boxes,
    'y',
    'h',
    [...starts, ...ends].map(({ y }) => y),
  );
  const lines = { xs, ys, boxes, drawn };
  const free = (doors, at) => {
    const own = doors.filter((door) => !isBusy(door, at));
    return own.length ? own : doors;
  };
  let best = null;
  for (const end of free(ends, 0)) {
    const found = search(end, free(starts, -1), lines);
    if (found && (!best || found.cost < best.cost)) best = found;
  }
  return best && tidy(best.points.reverse());
}

/** Two ways between the same two things lie beside each other. */
const moved = (door, by) => (door.dx ? { ...door, y: door.y + by } : { ...door, x: door.x + by });

/** The lines on which a way may go: past each box, near to it or with room for a head, half way between two of them, and through its ends. */
function linesOf(boxes, at, long, given) {
  const edges = boxes.flatMap((box) => [box[at], box[at] + box[long]]).sort((p, q) => p - q);
  const middles = edges.slice(1).flatMap((v, i) => {
    const wide = v - edges[i];
    return wide < 12 || wide > 6 * PAST_PX ? [] : [middle(v, edges[i])];
  });
  const past = [PAST_PX, TIP_PX].flatMap((px) =>
    boxes.flatMap((box) => [box[at] - px, box[at] + box[long] + px]),
  );
  const isInPicture = (v) => v >= MARGIN_PX && v <= (at === 'x' ? 1920 : 1080) - MARGIN_PX;
  const inside = [...middles, ...past].filter(isInPicture);
  return [...new Set([...given, ...inside].map(round))].sort((p, q) => p - q);
}

const round = (v) => Math.round(v * 10) / 10;
const DIRECTIONS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** The cheapest way from one door to one of the others, along the lines: a node is a crossing and the direction in which it was reached. */
function search(start, ends, lines) {
  const { xs, ys } = lines;
  const [i, j] = [xs.indexOf(round(start.x)), ys.indexOf(round(start.y))];
  const open = [{ i, j, dx: start.dx, dy: start.dy, cost: 0, from: null }];
  const done = new Set();
  while (open.length) {
    const [here] = open.splice(cheapest(open), 1);
    const key = [here.i, here.j, here.dx, here.dy].join();
    if (done.has(key)) continue;
    done.add(key);
    if (here.from && ends.some((end) => isAt(end, here, lines)))
      return { cost: here.cost, points: pointsTo(here, xs, ys) };
    open.push(...DIRECTIONS.map((to) => nextOf(here, to, lines)).filter(Boolean));
  }
  return null;
}

const cheapest = (open) =>
  open.reduce((best, { cost }, i) => (cost < open[best].cost ? i : best), 0);

/** Whether a way that has come so far stands before this door, and goes in square. */
const isAt = (door, { i, j, dx, dy }, { xs, ys }) =>
  round(door.x) === xs[i] && round(door.y) === ys[j] && door.dx === -dx && door.dy === -dy;

/** The next crossing in this direction, or null where something stands in between. A way leaves square to its side. */
function nextOf(here, [dx, dy], { xs, ys, boxes, drawn }) {
  const isTurn = dx !== here.dx || dy !== here.dy;
  if ((dx === -here.dx && dy === -here.dy) || (isTurn && !here.from)) return null;
  const [i, j] = [here.i + dx, here.j + dy];
  if (xs[i] === undefined || ys[j] === undefined) return null;
  const [x, y] = [xs[here.i], ys[here.j]];
  const to = [xs[i], ys[j]];
  if (boxes.some((box) => crosses([x, y], to, box))) return null;
  const own = Math.abs(to[0] - x) + Math.abs(to[1] - y);
  const px = own + besideCost([x, y], to, boxes) + acrossCost([x, y], to, drawn);
  const isAtEdge =
    to[1] < EDGE_PX || to[1] > 1080 - EDGE_PX || to[0] < EDGE_PX || to[0] > 1920 - EDGE_PX;
  const tip = here.tip ?? 0;
  const turn = TURN_COST + (isAtEdge ? EDGE_COST : 0) + Math.max(0, TIP_PX - tip) * SHORT_COST;
  // once it has turned, the stretch with the head is behind it
  return {
    i,
    j,
    dx,
    dy,
    cost: here.cost + px + (isTurn ? turn : 0),
    tip: isTurn ? TIP_PX : tip + own,
    from: here,
  };
}

/** What it costs to go along a thing, closer than a way should be. */
function besideCost(from, to, boxes) {
  const [along, over] = from[1] === to[1] ? [0, 1] : [1, 0];
  const [start, end] = [from[along], to[along]].sort((p, q) => p - q);
  let cost = 0;
  for (const { x, y, w, h } of boxes) {
    const [low, long] = [
      [x, w],
      [y, h],
    ][along];
    const [near, wide] = [
      [x, w],
      [y, h],
    ][over];
    const px = Math.min(end, low + long) - Math.max(start, low);
    const off = Math.max(near - from[over], from[over] - near - wide, 0);
    if (px > 1 && off < PAST_PX) cost += px * BESIDE_COST * (1 - off / PAST_PX);
  }
  return cost;
}

/** What it costs to go across ways that are there already. */
const acrossCost = ([ax, ay], [bx, by], drawn) =>
  ACROSS_COST *
  drawn
    .flatMap((points) => points.slice(1).map((point, i) => [points[i], point]))
    .filter(([[px, py], [qx, qy]]) => {
      if ((ay === by) === (py === qy)) return false;
      const [x, y] = ay === by ? [px, ay] : [ax, py];
      const isOn = (v, p, q) => v > Math.min(p, q) - 1 && v <= Math.max(p, q) + 1;
      return isOn(x, ax, bx) && isOn(x, px, qx) && isOn(y, ay, by) && isOn(y, py, qy);
    }).length;

function pointsTo(node, xs, ys) {
  const points = [];
  for (let n = node; n; n = n.from) points.unshift([xs[n.i], ys[n.j]]);
  return points;
}

/** Only the ends and the turns. */
export const tidy = (points) =>
  points.filter((p, i) => {
    const [a, b] = [points[i - 1], points[i + 1]];
    if (a && a[0] === p[0] && a[1] === p[1]) return false;
    if (!a || !b) return true;
    return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1]));
  });
