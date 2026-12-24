// A place on the line: a number, or a time of day.
import { Node, problem } from '../../part/index.js';
import { quote } from '../../problems.js';
import { decimalsUpTo, digits } from '../shared/numbers.js';

const TIME_OF_DAY = /^(\d{1,2}):(\d\d)$/;
const CLOCK_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 180, 240, 360, 720];
const DAY = 1440;

export const isClockTime = (v) => typeof v === 'string' && TIME_OF_DAY.test(v);

/** '09:30' is minutes of the day; anything else is the number itself. */
export function placeOf(v) {
  if (!isClockTime(v)) return v;
  const [, hours, minutes] = v.match(TIME_OF_DAY);
  return hours * 60 + Number(minutes);
}

export const clockWords = (v) =>
  `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, '0')}`;

/** At most seven round times from one minute of the day to another. */
export function clockTicks(from, to) {
  const step = CLOCK_STEPS.find((minutes) => (to - from) / minutes <= 6) ?? DAY;
  const ticks = [];
  for (let v = Math.ceil(from / step) * step; v <= to; v += step) ticks.push(v);
  return ticks;
}

/** A place on the line, or what is wrong with it. */
export function checkedPlace(ruler, v) {
  if (typeof v === 'function' || v instanceof Node || v?.isValue) return v;
  const place = placeOf(v);
  const from = Math.min(...ruler.tracks.from.values());
  const to = Math.max(...ruler.tracks.to.values());
  if (typeof place !== 'number' || Number.isNaN(place)) {
    problem(
      `${quote(v)} is not a place on ${ruler.title}`,
      ruler.clocked ? "write it like '10:30'" : 'give a number',
    );
    return from;
  }
  if (place < from || place > to) {
    problem(
      `${quote(v)} is not on ${ruler.title}, which goes from ${writePlace(ruler, from)} to ${writePlace(ruler, to)}`,
      'make the ruler longer, or give a place on it',
    );
  }
  return place;
}

/** How a place is written. */
export function writePlace(ruler, v) {
  return ruler.clocked ? clockWords(v) : digits(v, decimalsUpTo(4, v));
}
