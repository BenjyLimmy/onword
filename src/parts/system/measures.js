// The measures of a system, in px. Words, and what is round them, are so large at growth 1.

export const TEXT_PX = 45;
/** Two systems under each other keep words of 42 px; where there is room they grow. */
export const GROWTH = { least: 42 / TEXT_PX, most: 1.4 };
/** What is too wide is refused, and drawn so much smaller that all of it is seen. */
export const LEAST_DRAWN = 0.45;

export const TITLE_STYLE = { size: 46, weight: 700 };
export const NAME_STYLE = { size: 48, weight: 700 };
export const PLACE_STYLE = { size: TEXT_PX, weight: 600 };
export const CODE_STYLE = { size: TEXT_PX, font: 'mono' };

/** The room of a system: alone at most, and the lower of two under each other. */
export const FULL_PX = { w: 1840, h: 976 };
export const LOW_PX = 476;
export const HIGH_PX = 864;

/** From the edge of the ground to what stands on it. */
export const MARGIN_PX = 14;
/** The strip of the title, and that of a name. */
export const TITLE_PX = 68;
export const HEAD_PX = 78;
/** Below the last level of a thing. */
export const FOOT_PX = 14;
export const EDGE_PX = 7;
/** A line, or a place, with the room round it: at growth 1, and at the least. */
export const LEVEL_PX = { usual: 73, least: 56 };

/** From thing to thing. */
export const GAP_PX = { least: 44, easy: 58, most: 104 };
/** Between the sides of a thing and what is in it. */
export const INSET_PX = 14;
export const SIDE_PX = 20;

/** The sign of a thing, and the room between it and a name beside it. */
export const ICON_PX = 54;
export const BESIDE_PX = 14;
/** So low the middle of a name under its sign is, and so high the two of them are. */
export const UNDER_PX = 98;
export const OVER_PX = 130;

/** What a place holds. */
export const CONTENT_PX = { w: 126, h: 58, side: 22 };
