// How a part looks in its states.

import { piece, tone } from '../draw/index.js';
import { clamp, mix, Swap, smooth } from '../time/index.js';

/** Text sizes at scale 1. */
export const PX = { s: 40, m: 52, l: 72, xl: 104 };

export const STATES = ['plain', 'ghost', 'off', 'busy', 'ok', 'no'];

/** The colours of what no longer counts: there, but pale and without a fill. */
export const OUT = {
  fill: 'ground',
  rim: 'line',
  edge: 'line',
  text: 'muted',
  second: 'faint',
  line: 'faint',
};

const tones = new Map();
export const toneOf = (hue, look) => {
  const key = look + hue;
  if (!tones.has(key)) tones.set(key, { ...tone(hue, look), ink: hue ? `${hue}.ink` : 'ink' });
  return tones.get(key);
};

/** How much of a changing text is this one: 0, 1 or between. */
export function share(text, name) {
  if (!(text instanceof Swap)) return text === name ? 1 : 0;
  return mix(share(text.from, name), text.to === name ? 1 : 0, text.p);
}

/**
 * The face of a box: a solid piece with a thick lower edge, in the part's colour; outline when it
 * is a ghost, flat when it is off, and the change between them. Returns the middle of the face.
 */
export function panel(pen, s, x = 0, y = 0, w = s.w, h = s.h, options = {}) {
  const { state } = s;
  const drawn = (as) => piece(pen, x, y, w, h, { tone: s.tone, ...options, state: as ?? 'plain' });
  if (!(state instanceof Swap)) return drawn(state);
  const { from, to, p } = state;
  let middle;
  const layer = (alpha, as) =>
    pen.group({ alpha }, () => {
      middle = drawn(as);
    });
  if (p < 1) layer(to === 'ghost' ? 1 - p : 1, from);
  if (p > 0) layer(p, to);
  return middle;
}

/**
 * 1 where a thing stands in its small form (held, or the head of a lane), 0 elsewhere, between the
 * two while it goes there.
 */
export function smallness(node, t) {
  const home = node.homeAt(t);
  const now = home?.small ? 1 : 0;
  const before = node.homes[node.homes.indexOf(home) - 1];
  if (!before || !home.d || t >= home.t + home.d) return now;
  return mix(before.small ? 1 : 0, now, smooth(clamp((t - home.t) / home.d)));
}
