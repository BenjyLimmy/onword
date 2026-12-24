// Small questions about kids in an order: which of them count, where they glide, who has to pass whom.
import { clamp, LAST, mix, out, rig } from '../../part/index.js';
import { travel } from '../../time/index.js';
import { colourShare } from './tint.js';

/** What has a position: not a header, not a piece that says itself where it is. */
export const isInOrder = (k) => !k.def.rect && !k.head;
export const inOrder = (node) => node.kids.filter(isInOrder);

/** What the verbs that add something take. */
export const ADD_OPTIONS = {
  push: ['as', 'from', 'copy'],
  insert: ['as', 'from', 'copy'],
  to: ['as', 'from', 'copy'],
};
/** What an ordered piece needs besides its own props. */
/** The names of the props below, which only the verbs move. */
export const CARRIED = ['lift', 'slide', 'aside'];
export const CARRIED_PROPS = { lift: ['amount', 0], slide: ['number', 0], aside: ['fixed', 0] };

/** f(kids, since) while they make room: it moves in step with them. */
export function followMembers(node, t, f, d) {
  let v = f(node.members.first, -Infinity);
  for (const key of node.members.keys) {
    if (key.t > t) break;
    const seconds = d ?? rig.film?.paceAt(key.t) ?? LAST.move;
    v = mix(v, f(key.to, key.t), key.cut ? 1 : travel(clamp((t - key.t) / seconds)));
  }
  return v;
}

/** From .keep() on, what is left stands in the middle of the room that all had. `since`: when this order began. */
export const centred = (node, since) => since >= (node.middle ?? Infinity) - 1e-6;

/** The pieces that stand in it at t, also those on their way in or out. */
export const present = (node, t) =>
  node.pieces.filter((k) => isInOrder(k) && k.homes.findLast((h) => h.t <= t)?.parent === node);

/** How far a piece that leaves at an end has gone, in its own lengths. */
export const glideAt = (s) => s.slide * Math.min(1, 10 * (1 - s.enter));

/** The fewest things that have to pass the others on the way from one order to the other. */
export function mustPass(was, now) {
  // whoever is in the longest run that keeps its order stays
  const places = now.map((k) => was.indexOf(k));
  const runLength = places.map(() => 1); // of the longest run that ends here
  const previous = places.map(() => -1); // the one before it in that run
  let last = -1;
  places.forEach((place, i) => {
    for (let j = 0; j < i; j++) {
      if (places[j] >= place || runLength[j] + 1 <= runLength[i]) continue;
      runLength[i] = runLength[j] + 1;
      previous[i] = j;
    }
    if (last < 0 || runLength[i] > runLength[last]) last = i;
  });
  const stay = new Set();
  for (let i = last; i >= 0; i = previous[i]) stay.add(i);
  return now.filter((_, i) => !stay.has(i));
}

/** Picks a piece up for d seconds: it is a card that covers what it passes. */
export function liftOver(k, t, d) {
  const track = k.tracks.lift;
  if (!track) return;
  track.keys = track.keys.filter((x) => x.t < t);
  track
    .key(t, k.def.card && colourShare(k.tracks.as.target()) ? 0 : 0.12, 1, out)
    .key(t + d - 0.1, 0.2, 0);
}

/** Numbers by size, everything else by its text. */
export function compare(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  const [one, other] = [String(a), String(b)];
  if (one === other) return 0;
  return one < other ? -1 : 1;
}
