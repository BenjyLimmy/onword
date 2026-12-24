// Sizes and looks that the ruler and what stands on it share.

import { rig } from '../../part/index.js';
import { unitOnLine, withUnit } from '../shared/numbers.js';
import { writePlace } from './places.js';

export const WORDS_STYLE = { size: 's', weight: 700 };
export const NUMBER_STYLE = { size: 40, weight: 500 };

/** One row for the words of events, and one for spans. */
export const ROW_PX = 54;
export const LANE_PX = 100;
export const BAND_PX = 30;
/** The shortest stem of an event. */
export const STEM_PX = 90;
/** Between the line and what stands on it. */
export const RISE_PX = 14;

export const lineColour = (s) => (s.hue ? s.tone.line : 'ink');
export const inkColour = (s) => (s.hue ? s.ink : 'ink');

const NUMBERS_ROOM_PX = 72;
/**
 * At both ends, so that the last number stays inside; the same
 * with and without numbers, so that rulers under each other agree.
 */
const RIM_PX = 64;

/** Room under the line for its numbers. */
export function footOf(ruler) {
  return ruler.now.ticks === false ? 20 : NUMBERS_ROOM_PX;
}

/** Room at the two ends: for half of the widest number there ever is, and for the unit. */
export function endRooms(ruler, pen) {
  const { film } = rig;
  if (ruler.rim?.film === film) return ruler.rim;
  const { before, behind } = unitOnLine(ruler.now.unit);
  const widthOf = (v) => pen.measure(withUnit(writePlace(ruler, v), before), NUMBER_STYLE);
  const halfOf = (name) => {
    const places = ruler.tracks[name].values().filter((v) => typeof v === 'number');
    return Math.max(0, ...places.map((v) => widthOf(v) / 2));
  };
  const unitWidth = behind ? pen.measure(behind, NUMBER_STYLE) : 0;
  ruler.rim = {
    film,
    left: Math.max(RIM_PX, Math.ceil(halfOf('from'))),
    right: Math.max(RIM_PX, Math.ceil(halfOf('to') + unitWidth)),
  };
  return ruler.rim;
}
