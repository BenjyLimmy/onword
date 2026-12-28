// Numbers of the layout that several files use, in px of the stage.
import { TRAVEL } from '../time/index.js';

export const FRAME = { x: 96, y: 96, w: 1728, h: 888 };
/** The same for a picture with a part that is `wide`. Below it is room for the captions of a player. */
export const WIDE_FRAME = { x: 40, y: 40, w: 1840, h: 976 };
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

/**
 * What a picture opens with is its subject until the others come. It stands off the middle by no
 * more than OFF_MIDDLE, and as large as `room` allows, if that is at least `larger` times the scale
 * of the whole: a smaller gain is not worth a change of size.
 *
 * `least`: seconds for which it has to stand there, or the first move is over before it was seen.
 * `whole`: what opens with a larger share of the picture than this is nearly all of it, and stays.
 * `alike`: one of two scales will do for both where the other is not this many times as large.
 * `empty`: seconds for which the room that was made may wait for what comes into it.
 */
export const OPENING = {
  least: 1,
  whole: 0.45,
  larger: 1.25,
  alike: 1.34,
  room: [1000, 770],
  empty: 1.5,
};

/**
 * Behind an opening that has made room: nearer to the edge of the frame than to its middle, and for
 * how many seconds that is too long. Two moves in one picture have to be worth more than one.
 */
export const AT_EDGE = { off: [480, 270], long: 4 };
