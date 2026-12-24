// How a part looks in its states.

import { piece, tone } from '../draw/index.js';
import { clamp, mix, Swap, smooth } from '../time/index.js';

/** Text sizes at scale 1. */
export const PX = { s: 40, m: 52, l: 72, xl: 104 };

/** The scale with which a thing comes into its outline. */
const LEAST_IN_OUTLINE = 0.85;

export const STATES = ['plain', 'ghost', 'off', 'busy', 'ok', 'no'];

/** The colours of what is only an outline, or no longer counts and has no colour: without a fill. */
const OUT = {
  fill: 'ground',
  rim: 'line',
  edge: 'line',
  text: 'muted',
  second: 'faint',
  line: 'faint',
};

/** The colours of what no longer counts, before it is made pale. What had a colour keeps a trace of it: it still says which one of them this was. */
export function outTone(hue, look) {
  if (!hue) return OUT;
  const [line, soft] = [`${hue}.line`, `${hue}.soft`];
  if (look === 'rimmed') return { ...OUT, rim: line, edge: line, line };
  return { ...OUT, fill: soft, rim: line, edge: line, text: `${hue}.ink`, line };
}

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
  const layer = (alpha, as, scale = 1) =>
    pen.group({ alpha, scale, cx: x + w / 2, cy: y + h / 2 }, () => {
      middle = drawn(as);
    });
  if (p < 1) layer(to === 'ghost' ? 1 - p : 1, from);
  // into an empty outline something comes, and fills it
  if (p > 0) layer(p, to, from === 'ghost' ? mix(LEAST_IN_OUTLINE, 1, p) : 1);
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
