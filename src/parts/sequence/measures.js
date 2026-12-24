// The measures of a sequence.

/** From an arrow to a lane. */
export const ARROW_GAP_PX = 14;
/** From the top of a row to its arrow. */
export const ARROW_DEPTH_PX = 62;
/** Under the heads. */
export const HEAD_GAP_PX = 44;
/** Under the last row. */
export const FOOT_PX = 30;
export const HIGHEST_HEAD_PX = 130;

/** What fits the frame at scale 1. */
export const FULL_PX = { w: 1728, h: 888 };
/** The height of a row: squeezed, at ease, at most. */
export const ROW_PX = { least: 80, usual: 118, most: 150 };
export const LEAST_ROWS = 3;
/** From lane to lane. */
export const LANE_GAP_PX = { usual: 300, most: 640 };

/** A part that is sent: its widest, its highest in one row and in two. */
export const LOAD_PX = { w: 240, inOneRow: 84, inTwoRows: 190 };

export const WORD_STYLE = { size: 's', weight: 700 };
