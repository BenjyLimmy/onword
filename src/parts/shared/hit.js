// How something comes that strikes: faster and faster.

import { mix } from '../../part/index.js';

/** What strikes, and what is refused at a door, does not slow down before it. */
export const easeHit = (p) => mix(p, p ** 1.5, 0.65);
