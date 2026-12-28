// What every part is made of, and what a new part needs from the others.

import { authorVerbs } from './author-verbs.js';
import { changing } from './change.js';
import { guarded } from './given.js';
import { Node } from './node.js';

// Here and not in node.js: the verbs need Span, which is a Node.
Object.assign(Node.prototype, changing);
for (const [verb, fn] of Object.entries(authorVerbs)) Node.prototype[verb] = guarded(verb, fn);

export { badge, dot, ring, slot } from '../draw/index.js';
export { amount, clamp, isLive, LAST, linear, mix, out, Swap, smooth } from '../time/index.js';
export { part } from './define.js';
export { saysEnd, tellsEnd } from './ends.js';
export { chainOf, holderAt, parentAt, standsIn, standsOn } from './homes.js';
export { all, flat } from './many.js';
export { checkSeconds, isOptions, known, lastOptions } from './options.js';
export { madeOutsideFilm, problem, rig } from './rig.js';
export { readBy, seenAt } from './seen-at.js';
export { HEARD_FIRST, heardAt, knownSound, SOUNDS, soundedAs } from './sounds.js';
export { Span } from './span.js';
export { PX, panel, share, smallness } from './states.js';
export { Node };
