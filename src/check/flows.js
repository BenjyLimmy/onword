// What goes on by itself, as a viewer sees it: new at first, then in the background, until it
// looks different. So traffic counts as something to look at, and a wheel that only turns does not
// fill a film.
import { oncePerFilm } from './once.js';
import { piecesOf } from './pieces.js';

/** So long a viewer looks at what goes on before it is background. */
const WATCHED_S = 8;
const LOOK_S = 0.5;
/** So much more or less of one look is another picture: more than a few, and more than a share. */
const NEWS = { count: 3, share: 0.3, size: 0.5 };

const isSeen = (film, node) => film.presence(node) > 0.3;

/** What of a drawing can be news: how many there are of each look, and how large a single piece is. */
function looksOf(film, node) {
  const looks = new Map();
  for (const { look, words, box } of piecesOf(film, node, film.place(node))) {
    if (words) continue;
    const one = looks.get(look) ?? { count: 0 };
    looks.set(look, { count: one.count + 1, size: Math.hypot(box[2] - box[0], box[3] - box[1]) });
  }
  return looks;
}

const isOther = (a, b, least, share) =>
  Math.abs(a - b) >= least && Math.abs(a - b) >= share * Math.max(a, b);

function isNews(before, now) {
  for (const look of new Set([...before.keys(), ...now.keys()])) {
    const [a, b] = [before.get(look), now.get(look)];
    if (!a || !b) return true;
    if (isOther(a.count, b.count, NEWS.count, NEWS.share)) return true;
    if (a.count === 1 && b.count === 1 && isOther(a.size, b.size, 1, NEWS.size)) return true;
  }
  return false;
}

/** The looks of what follows a flow at t: a link by how many wait on it. */
function lookAt(film, node) {
  if (!node.def.overlay) return looksOf(film, node);
  return new Map([['waiting', { count: node.waiting }]]);
}

/** When something that goes on looks different from how it did when it was last new. */
function timesOfNews(film, node, from, until) {
  const times = [];
  let last = null;
  for (let t = from + LOOK_S; t < until; t += LOOK_S) {
    const now = film.at(t, () => (isSeen(film, node) ? lookAt(film, node) : null));
    if (now && last && isNews(last, now)) times.push(t);
    if (now && (!last || times.at(-1) === t)) last = now;
  }
  return times;
}

/** Whether a flow is another one than what went on there before. */
function isTurn(film, flow) {
  const isSame = (other) => other.value === flow.value && other.node === flow.node;
  const before = film.flows.slice(0, film.flows.indexOf(flow)).findLast(isSame);
  return before?.rate !== flow.rate || (flow.served !== undefined && before.served !== flow.served);
}

/** The parts in which something goes on: { node, flow, from, until }. */
export const goingOn = oncePerFilm((film) =>
  film.nodes.flatMap((node) =>
    (node.flows ?? [])
      .map((flow) => ({
        node,
        flow,
        from: Math.max(flow.t, node.homes[0]?.t ?? node.seen?.keys[0]?.t ?? 0, 0),
        until: Math.min(flow.until, film.duration),
      }))
      .filter(({ from, until }) => until > from),
  ),
);

/** The stretches in which what goes on is something to look at: [from, to][]. */
export function watchedSpans(film) {
  return goingOn(film).flatMap(({ node, flow, from, until }) => {
    const isLine = node.def.overlay;
    // a number, a bar or an axis that goes on says something else at every moment
    if (!isLine && node.def.name !== 'custom') return [[from, until]];
    const news = timesOfNews(film, node, from, isLine ? film.duration : until);
    const begins = flow.clock || isTurn(film, flow) ? [from, ...news] : news;
    return begins.map((t) => [t, Math.min(t + WATCHED_S, Math.max(until, t))]);
  });
}

/** What goes on during a stretch, or nothing. */
export const goingOnIn = (film, from, to) =>
  goingOn(film)
    .filter((one) => Math.min(one.until, to) - Math.max(one.from, from) > 1)
    .filter(({ node }) => film.at((from + to) / 2, () => isSeen(film, node)))
    .map(({ node }) => node);
