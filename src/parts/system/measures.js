// The measures of a system, in px. Those of its things are in shared/plate.js.

import { TEXT_PX } from '../shared/plate.js';

/** Two systems under each other keep words of 42 px; where there is room they grow. */
export const GROWTH = { least: 42 / TEXT_PX, most: 1.4 };
/** What is too wide is refused, and drawn so much smaller that all of it is seen. */
export const LEAST_DRAWN = 0.45;

export const TITLE_STYLE = { size: 46, weight: 700 };

/** The room of a system: alone at most, and the lower of two under each other. */
export const FULL_PX = { w: 1840, h: 976 };
export const LOW_PX = 476;
export const HIGH_PX = 864;

/** From the edge of the ground to what stands on it. */
export const MARGIN_PX = 14;
/** The strip of the title. */
export const TITLE_PX = 68;
/** Below the last level of a thing. */
export const FOOT_PX = 14;

/** From thing to thing. */
export const GAP_PX = { least: 44, easy: 58, most: 104 };

/** So high a sign and the name under it are. */
export const OVER_PX = 130;
