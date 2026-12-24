// Numbers of the layout that several files use, in px of the stage.
import { TRAVEL } from '../time/index.js';

export const FRAME = { x: 96, y: 96, w: 1728, h: 888 };
export const STEPS = [1.5, 1.35, 1.2, 1.1, 1, 0.9];
export const LARGER = [1.75, 2];
export const STAGE_HIGH = 1080;

/**
 * A picture lower than `share` of the frame for longer than `seconds` is shown larger where the
 * width allows it; one that is too wide for that and stays under `empty` is reported.
 */
export const LEAST = { share: 0.4, empty: 0.3, seconds: 14 };

/** What a line needs that carries no word: across, down. */
export const BARE_LINE = { normal: [180, 140], tight: [120, 96], close: [104, 84] };

export const BESIDE_GAP = 18;

/** The label over a part: how high its strip is, and how far above the part its middle lies. */
export const CAPTION = { high: 60, middle: 30 };

/** Room that is kept may hold a picture so many px off the middle, across and down, for LONG_S. */
export const OFF_MIDDLE = [230, 130];
export const LONG_S = 2.4;

/**
 * What comes so many seconds later gets no room until then, where the picture would stand off the
 * middle by more than `off` px for that: it stands in the middle, and moves once, at `slow` px a
 * second and for no less than `least` seconds, in the silence before the sentence that brings it.
 */
export const LATER = { long: 8, off: [120, 80], slow: TRAVEL.speed / 2, least: 1, most: 1.6 };
