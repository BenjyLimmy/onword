// What axes, planes and their pieces share.

import { holderAt } from '../../part/index.js';

/** A number, or something that gives one at every frame. */
export const numeric = (v) => typeof v === 'number' || typeof v === 'function' || !!v?.isValue;

/** The axes or the plane a piece belongs to, also before it stands on them. */
export const ownerOf = (node) => holderAt(node);
