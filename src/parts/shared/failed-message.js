// What becomes of a message that does not arrive: it falls off its line, or off a door that is shut.

import { clamp, problem, smooth } from '../../part/index.js';

/** Seconds from the end of its way until it begins to fade, and that it fades. */
export const FALL_S = 0.38;
export const FADE_S = 0.36;
export const FAIL_S = FALL_S + FADE_S;

/** It stands so long at the door before it falls: the blow is seen. */
const BLOW_S = 0.08;
/** px a second, twice: calm, and still with a weight. */
const GRAVITY = 340;
/** px that a door throws it back, that it still goes on where the line is whole, and that it falls beside a line that runs down. */
const THROWN_PX = 44;
const CARRIED_PX = 26;
const ASIDE_PX = 64;
/** On the lid of a thing below it lies: it hops so high, in so many seconds. */
const HOP = { px: 30, s: 0.4 };
/** How far it tips over, in turns. */
const TIPS = 0.045;

const DOOR = { width: 12, beyond: 18, shutsWithin: 120 };

const slowing = (p) => 1 - (1 - clamp(p)) ** 2;

/**
 * How its way ends: 'refused' at a thing that is there and says no, 'lost' on the line, or null: it
 * arrives. On a line that is cut everything is lost.
 */
export function failureOf({ lost, refused }, isCut, title) {
  if (refused && (lost || isCut)) {
    const why = lost ? 'lost on the way' : `lost where ${title} is cut`;
    problem(
      `a message cannot be refused when it is ${why}`,
      lost
        ? 'write refused: true when the receiver says no, lost: true when it never gets there'
        : 'leave refused out, or .mend() the line first',
    );
  }
  if (lost || isCut) return 'lost';
  return refused ? 'refused' : null;
}

/**
 * Where it is `u` seconds after its way ended, from there: { x, y, tips }. `heading`: the direction
 * [dx, dy] in which it came. Beside a line that runs up or down there is room on one `side`, 1 right
 * or -1 left, and it falls as far as the thing `below` px under it.
 */
export function fallAt({ how, isCut, heading: [dx, dy], below }, u, side) {
  const isRefused = how === 'refused';
  const isLevel = Math.abs(dx) >= Math.abs(dy);
  const down = GRAVITY * Math.max(0, u - (isRefused ? BLOW_S : 0)) ** 2;
  const goesOn = isCut ? 0 : CARRIED_PX * slowing(u / 0.6);
  const along = isRefused ? -THROWN_PX * slowing(u / 0.45) : goesOn;
  const tips = TIPS * slowing(u / 0.6);
  const tipsTo = isRefused ? -Math.sign(dx) : Math.sign(dx);
  if (isLevel) return { x: dx * along, y: dy * along + down, tips: tipsTo * tips };
  const aside = side * ASIDE_PX * slowing(u / 0.6);
  if (!isRefused || dy < 0)
    return { x: aside, y: Math.min(dy * along + down, below), tips: side * tips };
  const hop = clamp(u / HOP.s);
  return { x: aside / 4, y: -4 * HOP.px * hop * (1 - hop), tips: (side * tips) / 2 };
}

/** How much of it is still seen `u` seconds after its way ended. */
export const shareLeft = (u) => 1 - smooth(clamp((u - FALL_S) / FADE_S));

/** The door shuts in front of what is refused: `left` px before it hits it. */
export const doorShut = (left) => smooth(clamp(1.2 - left / DOOR.shutsWithin));

/** From the middle of a door to its end, for something so large that comes to it. */
export const doorHalf = (size) => size / 2 + DOOR.beyond;

/** A door at the side of a thing, `shut` 0 to 1. */
export function drawDoor(pen, { flat, x, y, half, shut }) {
  const long = half * shut;
  if (long < DOOR.width / 2) return;
  const ends = flat ? [x, y - long, x, y + long] : [x - long, y, x + long, y];
  pen.line(...ends, { stroke: 'ink', width: DOOR.width });
}
