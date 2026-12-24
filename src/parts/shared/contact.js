// What a message does from the moment in which its front has met a thing: it goes in behind the side,
// turns into what changes there, or strikes and stops.

import { clamp, mix, smooth } from '../../part/index.js';
import { middle } from './way-geometry.js';

/** The longest that a message is still seen after it has met a thing. */
export const CONTACT_S = 0.8;
/** So long it takes to go in, by how fast it came; the longest, where it stood before. */
export const GOES_IN_S = [0.25, 0.42];
/** So long it goes on to the place where it turns into something, and so fast it does a long way. */
const BECOMES_S = [0.34, 0.75];
const BECOMES_PX_S = 520;
/** What strikes stands where it struck for so long, and then goes together with what it ended. */
export const STRUCK_S = { stands: 0.5, goes: 0.25 };
/** What is lost says so in this colour, in every film. */
export const LOST_HUE = 'red';
/** So deep it goes into a piece that changes and is larger than that. */
const MOST_DEEP_PX = 150;
/** Never smaller than this, however small the piece is that it turns into. */
const LEAST_PIECE_SCALE = 0.35;

/** It has its pace when it comes, and is slower the nearer it is to its place. */
const slowing = (p, by) => 1 - (1 - clamp(p)) ** by;

/** From 1 to 0 between two shares of its way. */
const fading = (p, from, to = 1) => 1 - smooth(clamp((p - from) / (to - from)));

/**
 * Where a message is `u` seconds after the contact: `front` is where it was then, `at` its place
 * inside, `edge` the side that hides it, `speed` the px a second with which it came. `share`: how
 * much of it is seen.
 */
export function placeAfterContact(m, goal, { w, h }, up, u) {
  const { how, target, where } = m.meets ?? {};
  const { front, at, edge, stays, speed } = { ...goal, ...where };
  const place = { at: front, k: 1, hides: [], share: 1 };
  if (m.handed) return place;
  if (how === 'strikes') {
    const { stands, goes } = m.meets.leaves ? { stands: 0, goes: STRUCK_S.goes } : STRUCK_S;
    return { ...place, share: fading(u, stands, stands + goes) };
  }
  const words = how === 'becomes' ? target(up) : null;
  if (words) return placeOnTheWayTo(words, place, w, h, u);
  if (stays) return { ...place, share: fading(u, 0, GOES_IN_S[0]) };
  const long = Math.hypot(at[0] - front[0], at[1] - front[1]);
  const p = u / (m.load ? GOES_IN_S[1] : clamp((1.5 * long) / speed, ...GOES_IN_S));
  const e = m.load ? smooth(clamp(p)) : slowing(p, 1.5);
  return {
    at: between(front, at, e),
    k: mix(1, m.load && edge ? shareThatFits(edge, w, h) : 1, e),
    hides: edge ? [edge] : [],
    share: edge ? Number(p < 1) : fading(p, 0.2),
  };
}

/** A part that is higher than the side of a thing gets as small as that side while it goes in. */
const shareThatFits = ({ flat, r }, w, h) => Math.min(1, flat ? r.h / h : r.w / w);

/** The middle of a small piece. A large one is reached as soon as the message is well inside. */
function placeIn({ x, y, w, h }, [frontX, frontY]) {
  const [deepX, deepY] = [w, h].map((size) => Math.min(size / 2, MOST_DEEP_PX));
  return [clamp(frontX, x + deepX, x + w - deepX), clamp(frontY, y + deepY, y + h - deepY)];
}

/** Over the side to the words or the piece `r`, and into them. */
function placeOnTheWayTo({ r, scale }, { at: front }, w, h, u) {
  const goal = scale === undefined ? placeIn(r, front) : middle(r);
  const long = Math.hypot(goal[0] - front[0], goal[1] - front[1]);
  const p = u / clamp(long / BECOMES_PX_S, ...BECOMES_S);
  const small = scale ?? clamp(Math.min(r.w / w, r.h / h), LEAST_PIECE_SCALE, 1);
  const e = slowing(p, 1.5);
  return { at: between(front, goal, e), k: mix(1, small, e), hides: [], share: fading(p, 0.5) };
}

const between = (a, b, p) => [mix(a[0], b[0], p), mix(a[1], b[1], p)];
