// The pieces of a drawing of the film's own, and how fast they go.
import { inspect } from '../draw/index.js';

/** The speed of one of many equal pieces is that of a moment: there is no telling them apart later. */
const MOMENT_S = 0.004;
/** What goes less far in a moment stands, as far as anybody sees. */
const STANDS_PX = 0.2;

/** Where a drawing is, in px of the stage; what the camera leaves where it is on the screen goes nowhere. */
export const placeOf = (film, node) =>
  film.isDocked(node) ? film.onScreen(film.place(node)) : film.place(node);

/** How far both ends of a side went together: what only grows on one side goes nowhere. */
export const shared = (a, b) => (a * b > 0 ? Math.sign(a) * Math.min(Math.abs(a), Math.abs(b)) : 0);

/** The way of a box [x0, y0, x1, y1] to another one, as [x, y] in px a second. */
export const speedOf = (p, q, seconds) => [
  shared(q[0] - p[0], q[2] - p[2]) / seconds,
  shared(q[1] - p[1], q[3] - p[3]) / seconds,
];

/**
 * Words by what they say, the rest by kind and colour.
 * @returns {{ key, look, words, box, alike }[]} key: its look and its number among those that look so; alike: how many do
 */
export function piecesOf(film, node, place) {
  const pen = film.pen();
  pen.start();
  try {
    node.def.draw.call(node, pen, { ...node.read(), w: place.w, h: place.h });
  } catch {
    return [];
  }
  const items = inspect(pen.finish()).filter((item) => item.alpha > 0.3);
  const lookOf = ({ kind, text, fill, stroke }) =>
    kind === 'text' ? `text ${text}` : `${kind} ${fill ?? ''} ${stroke ?? ''}`;
  const alike = new Map();
  for (const item of items) alike.set(lookOf(item), (alike.get(lookOf(item)) ?? 0) + 1);
  const count = new Map();
  const { x, y, k } = place;
  return items.map((item) => {
    const look = lookOf(item);
    count.set(look, (count.get(look) ?? 0) + 1);
    const many = alike.get(look);
    return {
      key: `${node.id} ${look} ${many} ${count.get(look)}`,
      look,
      words: item.kind === 'text',
      alike: many,
      box: [x + item.x0 * k, y + item.y0 * k, x + item.x1 * k, y + item.y1 * k],
    };
  });
}

/** How far apart the middles of two boxes are, squared. */
const apart = (p, q) => (p[0] + p[2] - q[0] - q[2]) ** 2 + (p[1] + p[3] - q[1] - q[3]) ** 2;

/** The pieces of one look, and each by its key. */
function sorted(pieces) {
  const looks = new Map();
  for (const piece of pieces) {
    if (!looks.has(piece.look)) looks.set(piece.look, []);
    looks.get(piece.look).push(piece);
  }
  return { looks, keys: new Map(pieces.map((piece) => [piece.key, piece])) };
}

/** Where a piece is a moment later: the nearest one that looks like it. */
function nextOf({ look, key, box }, { looks, keys }) {
  const same = keys.get(key);
  if (same && apart(same.box, box) < STANDS_PX ** 2) return same;
  let best = null;
  let least = Infinity;
  for (const one of looks.get(look) ?? []) {
    const far = apart(one.box, box);
    if (far >= least) continue;
    least = far;
    best = one;
  }
  return best;
}

/**
 * How fast each piece goes at t, by its key. Two moments are looked at, and the lower speed counts:
 * what comes in, goes out or begins again at the other end has not gone there.
 */
export function speedsAt(film, node, pieces, t) {
  const lookAt = (time) => sorted(film.at(time, () => piecesOf(film, node, placeOf(film, node))));
  const [soon, later] = [lookAt(t + MOMENT_S), lookAt(t + 2 * MOMENT_S)];
  const speeds = new Map();
  for (const piece of pieces) {
    const next = nextOf(piece, soon);
    const last = next && nextOf(next, later);
    if (!last) continue;
    const first = speedOf(piece.box, next.box, MOMENT_S);
    const second = speedOf(next.box, last.box, MOMENT_S);
    speeds.set(piece.key, Math.hypot(...first) < Math.hypot(...second) ? first : second);
  }
  return speeds;
}
